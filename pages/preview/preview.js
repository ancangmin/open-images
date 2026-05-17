const store = require('../../core/store/index')
const util = require('../../core/utils/util')
const imageHelper = require('../../core/utils/image-helper')
const tagService = require('../../modules/tag/tag-service')

// 页面级别的 AI 模块引用（app.js 初始化后可用）
let aiModule = null

Page({
  data: {
    photo: null,
    rating: 0,
    showActions: false,
    isFavorite: false,

    // AI 评分
    aiScore: 0,
    aiScoreLabel: '',
    aiLoading: false,
    aiApplied: false,
    aiSuggestions: [],

    // 标签
    tags: [],
    tagDefs: [],
    allTagDefs: [],
    showTagPicker: false,

    // 照片信息（用对象存储避免 WXS 无法计算）
    _dateStr: '',
    _sizeStr: '',
  },

  onLoad(options) {
    // 获取 AI 模块
    if (!aiModule) {
      try {
        const app = getApp()
        aiModule = app.globalData && app.globalData.ai
      } catch (e) { /* ignore */ }
    }

    // 初始化标签服务
    tagService.init()

    if (options.id) {
      this.loadPhoto(options.id)
    } else {
      util.toast('照片不存在')
      wx.navigateBack()
    }
  },

  loadPhoto(id) {
    const photo = store.getPhoto(id)
    if (!photo) return

    const tags = photo.tags || []
    const tagDefs = tagService.getPhotoTagDefs(photo)
    const allTagDefs = tagService.getAll()
    const aiScore = photo.aiScore || 0

    this.setData({
      photo,
      rating: photo.rating || 0,
      isFavorite: photo.favorite || false,
      tags,
      tagDefs,
      allTagDefs,
      aiScore,
      aiApplied: aiScore > 0,
      aiScoreLabel: aiScore > 0 ? aiScore + ' 星' : '',
      _dateStr: util.formatDate(photo.createTime),
      _sizeStr: photo.width ? `${photo.width} × ${photo.height}` : '未知',
    })
  },

  // =================== 评分 ===================

  onRate(e) {
    const { value } = e.detail
    if (!this.data.photo) return
    store.actions.setRating(this.data.photo.id, value)
    this.setData({ rating: value })
    if (value > 0) {
      util.toast(`已评分 ${value} 星`, 'success')
    }
  },

  onApplyAI() {
    if (!this.data.photo) return
    const aiScore = this.data.aiScore
    if (aiScore <= 0) return
    store.actions.setRating(this.data.photo.id, aiScore)
    this.setData({ rating: aiScore, aiApplied: true })
    util.toast(`已应用 AI 评分 ${aiScore} 星`, 'success')
  },

  // =================== AI 评分 ===================

  async onAIAnalyze() {
    if (!this.data.photo || this.data.aiLoading) return
    if (!aiModule) {
      util.toast('AI 模块未初始化')
      return
    }

    this.setData({ aiLoading: true })

    try {
      const result = await aiModule.rating.getStarRating(this.data.photo.src)
      if (result.success) {
        const aiScore = result.star || 0
        const aiRawScore = result.score || 0

        // 尝试获取详细分析（获取建议）
        let suggestions = []
        try {
          const detailResult = await aiModule.rating.analyze(this.data.photo.src)
          if (detailResult.success && detailResult.data) {
            suggestions = aiModule.rating.getSuggestions(detailResult.data)
          }
        } catch (e) { /* 建议非关键 */ }

        // 保存到 store
        store.actions.setAIScore(this.data.photo.id, {
          star: aiScore,
          score: aiRawScore,
          analysis: suggestions.length > 0 ? { suggestions } : null,
        })

        this.setData({
          aiScore,
          aiScoreLabel: aiScore + ' 星',
          aiLoading: false,
          aiSuggestions: suggestions,
        })
        util.toast(`AI 评分: ${aiScore} 星`, 'success')
      } else {
        this.setData({ aiLoading: false })
        util.toast(result.error?.message || 'AI 分析失败')
      }
    } catch (err) {
      this.setData({ aiLoading: false })
      util.toast('AI 分析异常')
      console.error('[Preview] AI analyze error:', err)
    }
  },

  // =================== 手势 ===================

  /** 滑动关闭（向下滑动超过阈值） */
  _touchStartY: 0,
  _touchStartX: 0,

  onTouchStart(e) {
    const touch = e.touches[0]
    this._touchStartY = touch.clientY
    this._touchStartX = touch.clientX
  },

  onTouchMove(e) {
    // 不做实时反馈（简化）
  },

  onTouchEnd(e) {
    const touch = e.changedTouches[0]
    if (!touch) return
    const dy = touch.clientY - this._touchStartY
    const dx = Math.abs(touch.clientX - this._touchStartX)
    // 向下滑动 > 120px 且竖直方向位移占主导则关闭
    if (dy > 120 && dy > dx * 1.5) {
      wx.navigateBack()
    }
  },

  // =================== 标签 ===================

  onToggleTag(e) {
    const { tagname } = e.currentTarget.dataset
    if (!this.data.photo) return

    const tags = this.data.tags
    const idx = tags.indexOf(tagname)
    let newTags
    if (idx === -1) {
      newTags = [...tags, tagname]
    } else {
      newTags = tags.filter((t) => t !== tagname)
    }

    store.actions.setTags(this.data.photo.id, newTags)
    this.setData({
      tags: newTags,
      tagDefs: tagService.getPhotoTagDefs({ tags: newTags }),
    })
  },

  onShowTagPicker() {
    this.setData({
      showTagPicker: true,
      allTagDefs: tagService.getAll(),
    })
  },

  onHideTagPicker() {
    this.setData({ showTagPicker: false })
  },

  // =================== 收藏 ===================

  onToggleFavorite() {
    if (!this.data.photo) return
    const photo = store.actions.toggleFavorite(this.data.photo.id)
    if (photo) {
      this.setData({ isFavorite: !this.data.isFavorite })
      util.toast(this.data.isFavorite ? '已收藏' : '已取消收藏')
    }
  },

  // =================== 操作 ===================

  onEdit() {
    if (!this.data.photo) return
    wx.navigateTo({
      url: `/pages/editor/editor?imagePath=${this.data.photo.src}`,
    })
  },

  onShare() {
    if (!this.data.photo) return
    wx.shareImageMessage({
      imagePath: this.data.photo.src,
    })
  },

  onDelete() {
    if (!this.data.photo) return
    wx.showModal({
      title: '删除照片',
      content: '确定要删除这张照片吗？',
      success: (res) => {
        if (res.confirm) {
          store.actions.deletePhoto(this.data.photo.id)
          util.toast('已删除', 'success')
          wx.navigateBack()
        }
      },
    })
  },

  onBack() {
    wx.navigateBack()
  },

  onSaveToAlbum() {
    if (!this.data.photo) return
    imageHelper.saveImageToAlbum(this.data.photo.src)
      .then(() => util.toast('已保存到相册', 'success'))
      .catch((err) => util.toast(err.message || '保存失败'))
  },
})
