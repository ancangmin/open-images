/**
 * 评级工具函数
 */

/**
 * 获取星级文字描述
 * @param {number} star - 1-5
 * @returns {string}
 */
function getStarLabel(star) {
  const map = {
    5: '完美',
    4: '优秀',
    3: '良好',
    2: '一般',
    1: '较差',
    0: '未评分',
  }
  return map[star] || '未评分'
}

/**
 * 获取星级对应的颜色
 * @param {number} star
 * @returns {string}
 */
function getStarColor(star) {
  const map = {
    5: '#ff9500',
    4: '#ff9d0a',
    3: '#ffb340',
    2: '#ffcc80',
    1: '#ffe0b2',
  }
  return map[star] || '#cccccc'
}

/**
 * 渲染星级显示（返回 ★ 星号字符串）
 * @param {number} star
 * @param {number} [max=5]
 * @returns {string}
 */
function renderStars(star, max = 5) {
  const filled = Math.max(0, Math.min(max, star || 0))
  const empty = max - filled
  return '★'.repeat(filled) + '☆'.repeat(empty)
}

/**
 * 按星级分组统计
 * @param {object[]} photos
 * @returns {object} { 1: count, 2: count, ..., unrated: count }
 */
function groupByRating(photos) {
  const groups = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, unrated: 0 }
  photos.forEach((p) => {
    const r = p.rating || 0
    if (r >= 1 && r <= 5) {
      groups[r] = (groups[r] || 0) + 1
    } else {
      groups.unrated++
    }
  })
  return groups
}

module.exports = {
  getStarLabel,
  getStarColor,
  renderStars,
  groupByRating,
}
