/**
 * Store Actions — 状态变更操作
 * 
 * 所有数据修改通过 actions 触发，单向数据流。
 */

const STORAGE_KEYS = require('./keys')

class StoreActions {
  constructor(store) {
    this.store = store
  }

  // =================== 照片操作 ===================

  /**
   * 添加照片
   * @param {object} photo - 照片数据
   * @returns {object} 添加后的照片
   */
  addPhoto(photo) {
    const { store } = this
    store.data.photos.unshift(photo)
    store.data._dirty = true
    store._save()
    return photo
  }

  /**
   * 批量添加照片
   * @param {object[]} photos
   * @returns {object[]}
   */
  addPhotos(photos) {
    const { store } = this
    store.data.photos = [...photos, ...store.data.photos]
    store.data._dirty = true
    store._save()
    return photos
  }

  /**
   * 更新单张照片
   * @param {string} id
   * @param {object} updates - 要更新的字段
   * @returns {object|null} 更新后的照片
   */
  updatePhoto(id, updates) {
    const { store } = this
    const index = store.data.photos.findIndex((p) => p.id === id)
    if (index === -1) return null

    const updated = { ...store.data.photos[index], ...updates, editTime: Date.now() }
    store.data.photos[index] = updated
    store.data._dirty = true
    store._save()
    return updated
  }

  /**
   * 删除照片
   * @param {string} id
   * @returns {boolean}
   */
  deletePhoto(id) {
    const { store } = this
    const index = store.data.photos.findIndex((p) => p.id === id)
    if (index === -1) return false

    store.data.photos.splice(index, 1)
    store.data._dirty = true
    store._save()
    return true
  }

  /**
   * 批量删除照片
   * @param {string[]} ids
   * @returns {number} 删除数量
   */
  deletePhotos(ids) {
    const { store } = this
    const idSet = new Set(ids)
    const before = store.data.photos.length
    store.data.photos = store.data.photos.filter((p) => !idSet.has(p.id))
    store.data._dirty = true
    store._save()
    return before - store.data.photos.length
  }

  /**
   * 设置照片评级
   * @param {string} id
   * @param {number} rating - 0-5（支持 0.5 步进）
   * @returns {object|null}
   */
  setRating(id, rating) {
    return this.updatePhoto(id, {
      rating: Math.max(0, Math.min(5, rating)),
    })
  }

  /**
   * 切换收藏
   * @param {string} id
   * @returns {object|null}
   */
  toggleFavorite(id) {
    const photo = this.store.getPhoto(id)
    if (!photo) return null
    return this.updatePhoto(id, { favorite: !photo.favorite })
  }

  /**
   * 设置照片标签
   * @param {string} id
   * @param {string[]} tags
   */
  setTags(id, tags) {
    return this.updatePhoto(id, { tags })
  }

  // =================== 标签批量操作（新增） ===================

  /**
   * 批量设置标签（添加/移除）
   * @param {string[]} photoIds
   * @param {string} tagName
   * @param {boolean} add - true=添加, false=移除
   * @returns {number} 受影响照片数
   */
  batchToggleTag(photoIds, tagName, add) {
    let count = 0
    photoIds.forEach((id) => {
      const photo = this.store.getPhoto(id)
      if (!photo) return
      const tags = photo.tags || []
      const idx = tags.indexOf(tagName)
      let newTags
      if (add && idx === -1) {
        newTags = [...tags, tagName]
      } else if (!add && idx !== -1) {
        newTags = tags.filter((t) => t !== tagName)
      } else {
        return
      }
      this.updatePhoto(id, { tags: newTags })
      count++
    })
    return count
  }

  /**
   * 批量评分
   * @param {string[]} photoIds
   * @param {number} rating
   * @returns {number} 受影响照片数
   */
  batchSetRating(photoIds, rating) {
    let count = 0
    photoIds.forEach((id) => {
      const r = this.setRating(id, rating)
      if (r) count++
    })
    return count
  }

  /**
   * 设置 AI 评分结果
   * @param {string} id
   * @param {object} aiResult - { aiScore, aiAnalysis? }
   * @returns {object|null}
   */
  setAIScore(id, aiResult) {
    return this.updatePhoto(id, {
      aiScore: aiResult.star || 0,
      aiRawScore: aiResult.score || 0,
      aiAnalysis: aiResult.analysis || null,
    })
  }

  // =================== 相册操作 ===================

  /**
   * 创建相册
   * @param {string} name - 相册名称
   * @returns {object}
   */
  createAlbum(name) {
    const { store } = this
    const album = {
      id: 'album_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6),
      name,
      coverId: null,
      photoCount: 0,
      createTime: Date.now(),
      sortOrder: store.data.albums.length,
    }
    store.data.albums.push(album)
    store.data._dirty = true
    store._save()
    return album
  }

  /**
   * 更新相册
   * @param {string} id
   * @param {object} updates
   */
  updateAlbum(id, updates) {
    const { store } = this
    const index = store.data.albums.findIndex((a) => a.id === id)
    if (index === -1) return null

    store.data.albums[index] = { ...store.data.albums[index], ...updates }
    store.data._dirty = true
    store._save()
    return store.data.albums[index]
  }

  /**
   * 删除相册（照片移到未分类）
   * @param {string} id
   */
  deleteAlbum(id) {
    const { store } = this
    const index = store.data.albums.findIndex((a) => a.id === id)
    if (index === -1) return false

    // 相册中的照片移到未分类
    store.data.photos.forEach((p) => {
      if (p.albumId === id) {
        p.albumId = null
        p.albumName = '未分类'
      }
    })

    store.data.albums.splice(index, 1)
    store.data._dirty = true
    store._save()
    return true
  }

  /**
   * 将照片移入相册
   * @param {string} photoId
   * @param {string} albumId
   */
  moveToAlbum(photoId, albumId) {
    const album = this.store.getAlbum(albumId)
    if (!album) return false

    this.updatePhoto(photoId, {
      albumId: album.id,
      albumName: album.name,
    })
    this._recalcAlbumCount(albumId)
    return true
  }

  /**
   * 批量移入相册
   * @param {string[]} photoIds
   * @param {string} albumId
   */
  batchMoveToAlbum(photoIds, albumId) {
    photoIds.forEach((id) => this.moveToAlbum(id, albumId))
  }

  /** 重新计算相册照片数 */
  _recalcAlbumCount(albumId) {
    const count = this.store.data.photos.filter((p) => p.albumId === albumId).length
    this.updateAlbum(albumId, { photoCount: count })
  }

  // =================== 批量操作 ===================

  /**
   * 清空所有数据
   */
  clearAll() {
    const { store } = this
    store.data.photos = []
    store.data.albums = []
    store.data._dirty = true
    store._save()
  }
}

module.exports = StoreActions
