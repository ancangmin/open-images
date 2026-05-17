const store = require('../../core/store/index')
const AlbumModel = require('./album-model')

const AlbumService = {
  getAlbums() {
    return store.getAlbums()
  },

  createAlbum(name) {
    const error = AlbumModel.validateName(name)
    if (error) return { success: false, error }
    const album = store.actions.createAlbum(name.trim())
    return { success: true, data: album }
  },

  renameAlbum(id, newName) {
    const error = AlbumModel.validateName(newName)
    if (error) return { success: false, error }
    const album = store.actions.updateAlbum(id, { name: newName.trim() })
    return { success: true, data: album }
  },

  deleteAlbum(id) {
    const result = store.actions.deleteAlbum(id)
    return { success: result }
  },

  getAlbumPhotos(albumId, filters = {}) {
    return store.getPhotos({ ...filters, albumId })
  },

  moveToAlbum(photoId, albumId) {
    store.actions.moveToAlbum(photoId, albumId)
    return { success: true }
  },

  batchMoveToAlbum(photoIds, albumId) {
    store.actions.batchMoveToAlbum(photoIds, albumId)
    return { success: true }
  },

  getAlbumCover(albumId) {
    const photos = store.getPhotos({ albumId })
    return photos.length > 0 ? photos[0] : null
  },
}

module.exports = AlbumService
