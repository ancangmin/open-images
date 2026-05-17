const RatingModel = {
  MAX_STAR: 5,
  MIN_STAR: 1,

  PRESET_TAGS: ['精选', '废片', '待修', '已修', 'RAW'],

  STAR_CONFIG: {
    5: { label: '完美', color: '#ff9500', desc: '构图、曝光、内容俱佳' },
    4: { label: '优秀', color: '#ff9d0a', desc: '整体表现出色' },
    3: { label: '良好', color: '#ffb340', desc: '中规中矩' },
    2: { label: '一般', color: '#ffcc80', desc: '有改进空间' },
    1: { label: '较差', color: '#ffe0b2', desc: '构图或曝光有待提升' },
    0: { label: '未评分', color: '#cccccc', desc: '' },
  },

  isValidRating(rating) {
    return Number.isInteger(rating) && rating >= 0 && rating <= 5
  },

  getStarConfig(star) {
    return this.STAR_CONFIG[star] || this.STAR_CONFIG[0]
  },
}

module.exports = RatingModel
