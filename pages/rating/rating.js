const store = require('../../core/store/index')
const ratingHelper = require('../../core/utils/rating-helper')
const tagService = require('../../modules/tag/tag-service')

Page({
  data: {
    photos: [],
    stats: null,
    aiStats: null,
    distribution: {},
    maxDistCount: 1,

    // 筛选
    selectedFilter: 0,
    filterOptions: [
      { value: 0, label: '全部' },
      { value: 5, label: '5星' },
      { value: 4, label: '4星' },
      { value: 3, label: '3星' },
      { value: 2, label: '2星' },
      { value: 1, label: '1星' },
      { value: -1, label: '未评分' },
    ],

    // 排序
    sortBy: 'createTime',
    sortOrder: 'desc',
    sortOptions: [
      { value: 'createTime', label: '导入时间' },
      { value: 'rating', label: '评分' },
      { value: 'aiScore', label: 'AI 评分' },
    ],
    showSortPicker: false,

    // 标签筛选
    tagDefs: [],
    selectedTag: '',

    // 补充统计
    aiAvgScore: '0.0',
    avgDeviation: null,

    // 骨架屏
    loading: true,
  },

  onLoad() {
    tagService.init()
    this.loadData()
  },

  onShow() {
    this.loadData()
  },

  onPullDownRefresh() {
    this.loadData()
    wx.stopPullDownRefresh()
  },

  loadData() {
    this.setData({ loading: true })
    const { sortBy, sortOrder, selectedTag } = this.data
    const photos = this._getFilteredPhotos()
    const stats = store.getStats()
    const aiStats = store.getAIStats()
    const distribution = this._calcDistribution()
    const maxDistCount = Math.max(...Object.values(distribution), 1)
    const tagDefs = tagService.getAll()

    setTimeout(() => {
      this.setData({
        photos,
        stats,
        aiStats,
        distribution,
        maxDistCount,
        tagDefs,
        aiAvgScore: aiStats.avgAIScore || '0.0',
        avgDeviation: aiStats.avgDeviation,
        loading: false,
      })
    }, 150)
  },

  _getFilteredPhotos() {
    const { selectedFilter, sortBy, sortOrder, selectedTag } = this.data
    const filters = { sortBy, sortOrder }

    if (selectedFilter === -1) {
      filters.noRating = true
    } else if (selectedFilter > 0) {
      filters.rating = selectedFilter
    }

    if (selectedTag) {
      filters.tag = selectedTag
    }

    return store.getPhotos(filters)
  },

  _calcDistribution() {
    const allPhotos = store.getPhotos()
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0, 0: 0 }
    allPhotos.forEach((p) => {
      const r = p.rating || 0
      if (dist[r] !== undefined) dist[r]++
    })
    return dist
  },

  // =================== 筛选 ===================

  onFilterChange(e) {
    const { value } = e.currentTarget.dataset
    this.setData({ selectedFilter: Number(value) }, () => {
      this.loadData()
    })
  },

  // =================== 排序 ===================

  onShowSortPicker() {
    this.setData({ showSortPicker: true })
  },

  onHideSortPicker() {
    this.setData({ showSortPicker: false })
  },

  onSortChange(e) {
    const { value } = e.currentTarget.dataset
    const [sortBy, sortOrder] = value.split(',')
    this.setData({
      sortBy,
      sortOrder: sortOrder || 'desc',
      showSortPicker: false,
    }, () => {
      this.loadData()
    })
  },

  // =================== 标签筛选 ===================

  onTagFilterChange(e) {
    const { tagname } = e.currentTarget.dataset
    const newTag = this.data.selectedTag === tagname ? '' : tagname
    this.setData({ selectedTag: newTag }, () => {
      this.loadData()
    })
  },

  // =================== 导航 ===================

  onPhotoTap(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/preview/preview?id=${id}` })
  },

  // =================== 辅助方法 ===================

  getStarLabel(rating) {
    return ratingHelper.getStarLabel(rating)
  },

  getDistPercent(count) {
    return this.data.maxDistCount > 0
      ? Math.round((count / this.data.maxDistCount) * 100)
      : 0
  },

  /** 获取排序选项的显示文本 */
  getSortLabel() {
    const { sortBy, sortOrder, sortOptions } = this.data
    const opt = sortOptions.find((o) => o.value === sortBy)
    const label = opt ? opt.label : '导入时间'
    return sortOrder === 'asc' ? `${label} ↑` : `${label} ↓`
  },
})
