/**
 * 标签业务逻辑服务
 *
 * 管理标签定义及照片-标签关系。
 * 标签定义存储在 app.globalData.tagDefs 中。
 * 照片-标签关系存储在 photo.tags（字符串数组）。
 */

const TagModel = require('./tag-model')

const STORAGE_KEY = 'watchxm_tag_defs'

class TagService {
  constructor() {
    this._tagDefs = []
  }

  // =================== 初始化 ===================

  /** 初始化：加载或创建预设标签 */
  init() {
    this._loadFromStorage()
    if (this._tagDefs.length === 0) {
      this._initPresets()
    }
    return this
  }

  /** 加载存储的标签定义 */
  _loadFromStorage() {
    try {
      const data = wx.getStorageSync(STORAGE_KEY)
      this._tagDefs = Array.isArray(data) ? data : []
    } catch (err) {
      console.warn('[TagService] 加载标签失败:', err)
      this._tagDefs = []
    }
  }

  /** 持久化标签定义 */
  _save() {
    try {
      wx.setStorageSync(STORAGE_KEY, this._tagDefs)
    } catch (err) {
      console.error('[TagService] 保存标签失败:', err)
    }
  }

  /** 初始化预设标签 */
  _initPresets() {
    this._tagDefs = TagModel.PRESET_TAGS.map((p) => TagModel.createPreset(p))
    this._save()
  }

  // =================== 标签定义管理 ===================

  /** 获取所有标签定义 */
  getAll() {
    return [...this._tagDefs]
  }

  /** 通过名称查找标签定义 */
  getByName(name) {
    return this._tagDefs.find((t) => t.name === name) || null
  }

  /** 通过 ID 查找标签定义 */
  getById(id) {
    return this._tagDefs.find((t) => t.id === id) || null
  }

  /**
   * 创建自定义标签
   * @param {string} name
   * @param {string} [color]
   * @param {string} [icon]
   * @returns {object|{error: string}}
   */
  create(name, color, icon) {
    if (!TagModel.isValidName(name)) {
      return { error: '标签名称无效（1-20 个字符）' }
    }
    if (this._tagDefs.some((t) => t.name === name.trim())) {
      return { error: '标签名称已存在' }
    }
    const tag = TagModel.create(name.trim(), color, icon)
    this._tagDefs.push(tag)
    this._save()
    return tag
  }

  /**
   * 更新标签
   * @param {string} id
   * @param {object} updates - { name?, color?, icon? }
   * @returns {object|null}
   */
  update(id, updates) {
    const idx = this._tagDefs.findIndex((t) => t.id === id)
    if (idx === -1) return null
    const tag = this._tagDefs[idx]
    if (updates.name && TagModel.isValidName(updates.name) && updates.name.trim() !== tag.name) {
      if (this._tagDefs.some((t) => t.name === updates.name.trim())) {
        return { error: '标签名称已存在' }
      }
      tag.name = updates.name.trim()
    }
    if (updates.color) tag.color = updates.color
    if (updates.icon) tag.icon = updates.icon
    this._tagDefs[idx] = tag
    this._save()
    return tag
  }

  /**
   * 删除标签
   * @param {string} id
   * @returns {boolean}
   */
  delete(id) {
    const idx = this._tagDefs.findIndex((t) => t.id === id)
    if (idx === -1) return false
    const tag = this._tagDefs[idx]
    // 预设标签不能删除
    if (tag.isPreset) return false
    this._tagDefs.splice(idx, 1)
    this._save()
    return true
  }

  // =================== 照片-标签操作 ===================

  /** 获取照片的所有标签定义 */
  getPhotoTagDefs(photo) {
    if (!photo || !Array.isArray(photo.tags)) return []
    return photo.tags
      .map((name) => this.getByName(name))
      .filter(Boolean)
  }

  /** 检查照片是否有某标签 */
  hasTag(photo, tagName) {
    return Array.isArray(photo.tags) && photo.tags.includes(tagName)
  }

  /**
   * 给照片添加标签
   * @param {object} photo - 照片对象
   * @param {string} tagName
   * @returns {string[]} 更新后的标签列表
   */
  addTagToPhoto(photo, tagName) {
    const tags = photo.tags || []
    if (tags.includes(tagName)) return tags
    return [...tags, tagName]
  }

  /**
   * 从照片移除标签
   * @param {object} photo
   * @param {string} tagName
   * @returns {string[]}
   */
  removeTagFromPhoto(photo, tagName) {
    const tags = photo.tags || []
    return tags.filter((t) => t !== tagName)
  }

  /**
   * 批量给多张照片设置标签
   * @param {object[]} photos
   * @param {string} tagName
   * @param {boolean} add - true=添加, false=移除
   * @returns {number} 受影响照片数
   */
  batchToggleTag(photos, tagName, add) {
    let count = 0
    photos.forEach((photo) => {
      const newTags = add
        ? this.addTagToPhoto(photo, tagName)
        : this.removeTagFromPhoto(photo, tagName)
      if (newTags.length !== (photo.tags || []).length) {
        photo.tags = newTags
        count++
      }
    })
    return count
  }
}

// 导出单例
module.exports = new TagService()
