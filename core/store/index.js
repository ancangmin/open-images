/**
 * WatchXM 全局 Store
 * 
 * 单例模式，管理所有应用数据。
 * 数据持久化通过 wx.setStorageSync / wx.getStorageSync。
 * 
 * 使用方式：
 *   const store = require('../../core/store/index')
 *   store.load()
 *   const photos = store.getPhotos()
 *   store.actions.addPhoto(photoData)
 */

const STORAGE_KEYS = require('./keys')
const StoreActions = require('./actions')

class Store {
  constructor() {
    this.data = {
      photos: [],
      albums: [],
      _dirty: false, // 是否有未保存的修改
    }
    this.actions = new StoreActions(this)
  }

  // =================== 初始化 ===================

  /**
   * 从本地存储加载数据
   */
  load() {
    try {
      const photos = wx.getStorageSync(STORAGE_KEYS.PHOTOS)
      const albums = wx.getStorageSync(STORAGE_KEYS.ALBUMS)

      this.data.photos = Array.isArray(photos) ? photos : []
      this.data.albums = Array.isArray(albums) ? albums : []
      this.data._dirty = false

      console.log(`[Store] 已加载 ${this.data.photos.length} 张照片, ${this.data.albums.length} 个相册`)
    } catch (err) {
      console.warn('[Store] 加载数据失败，使用默认空数据:', err)
      this.data.photos = []
      this.data.albums = []
    }
  }

  /**
   * 保存数据到本地存储
   */
  _save() {
    try {
      wx.setStorageSync(STORAGE_KEYS.PHOTOS, this.data.photos)
      wx.setStorageSync(STORAGE_KEYS.ALBUMS, this.data.albums)
      this.data._dirty = false
    } catch (err) {
      console.error('[Store] 保存数据失败:', err)
    }
  }

  // =================== 查询方法 ===================

  /**
   * 获取所有照片
   * @param {object} [filters]
   * @param {number} [filters.rating] - 星级筛选
   * @param {string} [filters.albumId] - 相册筛选
   * @param {boolean} [filters.favorite] - 收藏筛选
   * @param {string} [filters.tag] - 标签筛选（标签名）
   * @param {string} [filters.search] - 搜索关键词
   * @param {string} [filters.sortBy='createTime'] - 排序字段
   * @param {string} [filters.sortOrder='desc'] - 排序方向
   * @returns {object[]}
   */
  getPhotos(filters = {}) {
    let result = [...this.data.photos]

    // 筛选
    if (filters.albumId) {
      result = result.filter((p) => p.albumId === filters.albumId)
    }
    if (filters.rating && filters.rating > 0) {
      result = result.filter((p) => p.rating === filters.rating)
    }
    if (filters.favorite) {
      result = result.filter((p) => p.favorite)
    }
    if (filters.tag) {
      result = result.filter((p) => Array.isArray(p.tags) && p.tags.includes(filters.tag))
    }
    if (filters.noRating) {
      result = result.filter((p) => !p.rating || p.rating === 0)
    }
    if (filters.search) {
      const kw = filters.search.toLowerCase()
      result = result.filter(
        (p) =>
          (p.albumName && p.albumName.toLowerCase().includes(kw)) ||
          (p.tags && p.tags.some((t) => t.toLowerCase().includes(kw)))
      )
    }

    // 排序
    const sortBy = filters.sortBy || 'createTime'
    const sortOrder = filters.sortOrder || 'desc'
    result.sort((a, b) => {
      const va = a[sortBy]
      const vb = b[sortBy]
      // 处理 null/undefined 值
      const av = va == null ? 0 : va
      const bv = vb == null ? 0 : vb
      return sortOrder === 'desc' ? bv - av : av - bv
    })

    return result
  }

  /**
   * 获取单张照片
   * @param {string} id
   * @returns {object|null}
   */
  getPhoto(id) {
    return this.data.photos.find((p) => p.id === id) || null
  }

  /**
   * 获取所有相册
   * @returns {object[]}
   */
  getAlbums() {
    return [...this.data.albums].sort((a, b) => a.sortOrder - b.sortOrder)
  }

  /**
   * 获取单张相册
   * @param {string} id
   * @returns {object|null}
   */
  getAlbum(id) {
    return this.data.albums.find((a) => a.id === id) || null
  }

  /**
   * 获取统计信息
   * @returns {object}
   */
  getStats() {
    const photos = this.data.photos
    const rated = photos.filter((p) => p.rating > 0)
    return {
      total: photos.length,
      rated: rated.length,
      unrated: photos.filter((p) => !p.rating || p.rating === 0).length,
      favorite: photos.filter((p) => p.favorite).length,
      avgRating: rated.length > 0
        ? (rated.reduce((s, p) => s + (p.rating || 0), 0) / rated.length).toFixed(1)
        : '0.0',
    }
  }

  /**
   * 获取 AI 评分统计
   * @returns {object}
   */
  getAIStats() {
    const photos = this.data.photos
    const withAI = photos.filter((p) => p.aiScore && p.aiScore > 0)
    return {
      totalWithAI: withAI.length,
      avgAIScore: withAI.length > 0
        ? (withAI.reduce((s, p) => s + p.aiScore, 0) / withAI.length).toFixed(1)
        : '0.0',
      /** AI vs 人工偏差均值 */
      avgDeviation: (() => {
        const devs = photos.filter((p) => p.aiScore > 0 && p.rating > 0)
        if (devs.length === 0) return null
        const sum = devs.reduce((s, p) => s + Math.abs(p.aiScore - p.rating), 0)
        return (sum / devs.length).toFixed(1)
      })(),
    }
  }
}

// 导出单例
module.exports = new Store()
