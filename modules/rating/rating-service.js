const store = require('../../core/store/index')
const RatingModel = require('./rating-model')

const RatingService = {
  ratePhoto(photoId, rating) {
    if (!RatingModel.isValidRating(rating)) {
      return { success: false, error: '无效的评分值' }
    }
    const photo = store.actions.setRating(photoId, rating)
    return photo ? { success: true, data: photo } : { success: false, error: '照片不存在' }
  },

  batchRate(photoIds, rating) {
    if (!RatingModel.isValidRating(rating)) {
      return { success: false, error: '无效的评分值' }
    }
    const results = []
    photoIds.forEach((id) => {
      const photo = store.actions.setRating(id, rating)
      results.push({ id, success: !!photo })
    })
    return { success: true, data: results }
  },

  setTags(photoId, tags) {
    const photo = store.actions.setTags(photoId, tags)
    return photo ? { success: true, data: photo } : { success: false, error: '照片不存在' }
  },

  addTag(photoId, tag) {
    const photo = store.getPhoto(photoId)
    if (!photo) return { success: false, error: '照片不存在' }
    const currentTags = photo.tags || []
    if (currentTags.includes(tag)) return { success: true, data: photo }
    return this.setTags(photoId, [...currentTags, tag])
  },

  getPresetTags() {
    return RatingModel.PRESET_TAGS
  },

  getPhotosByRating(rating) {
    return store.getPhotos({ rating })
  },

  getRatingStats() {
    return store.getStats()
  },

  getRatingDistribution() {
    const photos = store.getPhotos()
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0, 0: 0 }
    photos.forEach((p) => {
      const r = p.rating || 0
      dist[r] = (dist[r] || 0) + 1
    })
    return dist
  },
}

module.exports = RatingService
