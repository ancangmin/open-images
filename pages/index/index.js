const store = require('../../core/store/index')
const util = require('../../core/utils/util')
const imageHelper = require('../../core/utils/image-helper')
const tagService = require('../../modules/tag/tag-service')

Page({
  data: {
    photos: [],
    stats: { total: 0, rated: 0, favorite: 0 },

    // 批量选择模式
    selecting: false,
    selectedIds: [],
    selectedCount: 0,

    // 标签服务（批量操作用）
    tagDefs: [],
    showBatchTagPicker: false,

    // 骨架屏
    loading: true,

    // 长按计时
    longPressTimer: null,
  },

  onLoad(options) {
    tagService.init()
    if (options && options.albumId) {
      this._albumFilter = options.albumId
    }
    this.loadData()
  },

  onShow() {
    this.loadData()
    // 退出选择模式
    this._exitSelectMode()
  },

  onPullDownRefresh() {
    this.loadData()
    wx.stopPullDownRefresh()
  },

  loadData() {
    // 切换到下一页时将 setTimeout 转为模拟加载
    this.setData({ loading: true })
    const filters = { sortBy: 'createTime', sortOrder: 'desc' }
    if (this._albumFilter) {
      filters.albumId = this._albumFilter
    }
    const photos = store.getPhotos(filters)
    const stats = store.getStats()
    const tagDefs = tagService.getAll()
    // 延迟 200ms 展示骨架屏效果（真实加载时可移除）
    setTimeout(() => {
      this.setData({ photos, stats, tagDefs, loading: false })
    }, 150)
  },

  // =================== 导入 ===================

  onAddPhoto() {
    if (this.data.selecting) return
    wx.showActionSheet({
      itemList: ['从相册选择', '拍照'],
      success: (res) => {
        const sourceType = res.tapIndex === 0 ? ['album'] : ['camera']
        this._importPhotos(sourceType)
      },
    })
  },

  async _importPhotos(sourceType) {
    try {
      const tempFiles = await imageHelper.chooseImage({
        count: 9,
        sourceType,
        sizeType: ['compressed'],
      })

      wx.showLoading({ title: '导入中...' })

      const newPhotos = []
      for (const filePath of tempFiles) {
        try {
          const info = await imageHelper.getImageInfo(filePath)
          newPhotos.push({
            id: util.generateId(),
            src: filePath,
            thumbnail: filePath,
            width: info.width,
            height: info.height,
            size: 0,
            albumId: null,
            albumName: '未分类',
            editHistory: [],
            editedSrc: null,
            rating: 0,
            tags: [],
            aiScore: 0,
            aiRawScore: 0,
            aiAnalysis: null,
            createTime: Date.now(),
            shootTime: 0,
            editTime: 0,
            favorite: false,
          })
        } catch (err) {
          console.warn('图片信息获取失败:', err)
        }
      }

      if (newPhotos.length > 0) {
        store.actions.addPhotos(newPhotos)
        util.toast(`已导入 ${newPhotos.length} 张照片`, 'success')
      }

      wx.hideLoading()
      this.loadData()
    } catch (err) {
      wx.hideLoading()
      if (err.message && !err.message.includes('cancel')) {
        util.toast('导入失败')
      }
    }
  },

  // =================== 批量选择模式 ===================

  /** 长按进入选择模式 */
  onLongPress(e) {
    const { id } = e.currentTarget.dataset
    if (this.data.selecting) return
    this._enterSelectMode()
    this._toggleSelect(id)
  },

  _enterSelectMode() {
    this.setData({ selecting: true, selectedIds: [], selectedCount: 0 })
  },

  _exitSelectMode() {
    this.setData({ selecting: false, selectedIds: [], selectedCount: 0, showBatchTagPicker: false })
  },

  onPhotoTap(e) {
    const { id } = e.currentTarget.dataset
    if (this.data.selecting) {
      this._toggleSelect(id)
    } else {
      wx.navigateTo({ url: `/pages/preview/preview?id=${id}` })
    }
  },

  _toggleSelect(id) {
    let selected = this.data.selectedIds
    const idx = selected.indexOf(id)
    if (idx === -1) {
      selected = [...selected, id]
    } else {
      selected = selected.filter((sid) => sid !== id)
    }
    this.setData({ selectedIds: selected, selectedCount: selected.length })
  },

  onCancelSelect() {
    this._exitSelectMode()
  },

  // =================== 批量操作 ===================

  /** 批量评分 */
  onBatchRate(e) {
    const { value } = e.currentTarget.dataset
    const count = this.data.selectedCount
    if (count === 0) return

    wx.showActionSheet({
      itemList: [`评 ${value} 星`, '取消选择'],
      success: (res) => {
        if (res.tapIndex === 0) {
          store.actions.batchSetRating(this.data.selectedIds, Number(value))
          util.toast(`已为 ${count} 张照片评分`, 'success')
          this._exitSelectMode()
          this.loadData()
        }
      },
    })
  },

  /** 批量删除 */
  onBatchDelete() {
    const count = this.data.selectedCount
    if (count === 0) return
    wx.showModal({
      title: '批量删除',
      content: `确定删除 ${count} 张照片吗？`,
      success: (res) => {
        if (res.confirm) {
          store.actions.deletePhotos(this.data.selectedIds)
          util.toast(`已删除 ${count} 张照片`, 'success')
          this._exitSelectMode()
          this.loadData()
        }
      },
    })
  },

  /** 批量标签 */
  onBatchTag() {
    const count = this.data.selectedCount
    if (count === 0) return
    this.setData({ showBatchTagPicker: true })
  },

  onBatchTagSelect(e) {
    const { tagname } = e.currentTarget.dataset
    const tag = tagService.getByName(tagname)
    if (!tag) return

    // 检查当前选中照片是否已有该标签
    const selectedPhotos = this.data.selectedIds.map((id) => store.getPhoto(id)).filter(Boolean)
    const allHaveTag = selectedPhotos.every((p) => tagService.hasTag(p, tagname))
    const add = !allHaveTag

    store.actions.batchToggleTag(this.data.selectedIds, tagname, add)
    util.toast(`${add ? '添加' : '移除'}标签「${tagname}」`, 'success')
    this._exitSelectMode()
    this.loadData()
  },

  onHideBatchTagPicker() {
    this.setData({ showBatchTagPicker: false })
  },

  // =================== 导航 ===================

  onAlbumTap() {
    wx.navigateTo({ url: '/pages/album/album' })
  },
})
