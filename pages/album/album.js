const store = require('../../core/store/index')
const util = require('../../core/utils/util')
const AlbumService = require('../../modules/album/album-service')

Page({
  data: {
    // 相册列表模式
    albums: [],
    showCreateDialog: false,
    newAlbumName: '',
    editingAlbum: null,

    // 相册详情模式
    albumDetail: null,
    albumPhotos: [],
    detailLoading: false,

    // 搜索
    searchKeyword: '',
    searchResults: [],
    showSearch: false,
  },

  onLoad() {
    this.loadAlbums()
  },

  onShow() {
    this.loadAlbums()
    // 如果处于详情模式，刷新照片列表
    if (this.data.albumDetail) {
      this._loadAlbumPhotos(this.data.albumDetail.id)
    }
  },

  onPullDownRefresh() {
    if (this.data.albumDetail) {
      this._loadAlbumPhotos(this.data.albumDetail.id)
    } else {
      this.loadAlbums()
    }
    wx.stopPullDownRefresh()
  },

  // =================== 相册列表 ===================

  loadAlbums() {
    const albums = AlbumService.getAlbums()
    this.setData({ albums })
  },

  showCreate() {
    this.setData({
      showCreateDialog: true,
      newAlbumName: '',
      editingAlbum: null,
    })
  },

  hideCreate() {
    this.setData({
      showCreateDialog: false,
      newAlbumName: '',
      editingAlbum: null,
    })
  },

  onNameInput(e) {
    this.setData({ newAlbumName: e.detail.value })
  },

  onConfirmCreate() {
    const { newAlbumName, editingAlbum } = this.data
    if (editingAlbum) {
      const result = AlbumService.renameAlbum(editingAlbum.id, newAlbumName)
      if (result.success) {
        util.toast('已重命名', 'success')
      } else {
        util.toast(result.error)
      }
    } else {
      const result = AlbumService.createAlbum(newAlbumName)
      if (result.success) {
        util.toast('相册已创建', 'success')
      } else {
        util.toast(result.error)
      }
    }
    this.hideCreate()
    this.loadAlbums()
  },

  // =================== 相册详情 ===================

  onAlbumTap(e) {
    const { id } = e.currentTarget.dataset
    const album = store.getAlbum(id)
    if (!album) return
    this._loadAlbumPhotos(id)
  },

  _loadAlbumPhotos(albumId) {
    const album = store.getAlbum(albumId)
    if (!album) {
      this.onBackToList()
      return
    }
    this.setData({ detailLoading: true })
    const photos = store.getPhotos({
      albumId,
      sortBy: 'createTime',
      sortOrder: 'desc',
    })
    this.setData({
      albumDetail: album,
      albumPhotos: photos,
      detailLoading: false,
    })
  },

  onBackToList() {
    this.setData({
      albumDetail: null,
      albumPhotos: [],
      searchKeyword: '',
      searchResults: [],
    })
    this.loadAlbums()
  },

  onPhotoTap(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/preview/preview?id=${id}` })
  },

  // =================== 搜索 ===================

  onToggleSearch() {
    this.setData({
      showSearch: !this.data.showSearch,
      searchKeyword: '',
      searchResults: [],
    })
  },

  onSearchInput(e) {
    const keyword = e.detail.value
    this.setData({ searchKeyword: keyword })
    if (keyword.trim().length > 0) {
      const results = store.getPhotos({ search: keyword.trim() })
      this.setData({ searchResults: results })
    } else {
      this.setData({ searchResults: [] })
    }
  },

  onSearchClear() {
    this.setData({ searchKeyword: '', searchResults: [] })
  },

  // =================== 相册编辑 ===================

  onEditAlbum(e) {
    const { id } = e.currentTarget.dataset
    const album = store.getAlbum(id)
    if (!album) return
    this.setData({
      showCreateDialog: true,
      newAlbumName: album.name,
      editingAlbum: album,
    })
  },

  onDeleteAlbum(e) {
    const { id } = e.currentTarget.dataset
    const album = store.getAlbum(id)
    wx.showModal({
      title: '删除相册',
      content: `确定删除"${album ? album.name : ''}"吗？相册内的照片不会被删除。`,
      success: (res) => {
        if (res.confirm) {
          AlbumService.deleteAlbum(id)
          util.toast('已删除', 'success')
          this.loadAlbums()
        }
      },
    })
  },
})
