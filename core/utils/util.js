/**
 * 通用工具函数
 */

/**
 * 生成唯一 ID
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10)
}

/**
 * 格式化日期
 * @param {number|string|Date} date
 * @param {string} [fmt='YYYY-MM-DD HH:mm']
 * @returns {string}
 */
function formatDate(date, fmt = 'YYYY-MM-DD HH:mm') {
  if (!date) return ''
  const d = new Date(date)
  if (isNaN(d.getTime())) return ''

  const pad = (n) => String(n).padStart(2, '0')
  const map = {
    'YYYY': d.getFullYear(),
    'MM': pad(d.getMonth() + 1),
    'DD': pad(d.getDate()),
    'HH': pad(d.getHours()),
    'mm': pad(d.getMinutes()),
    'ss': pad(d.getSeconds()),
  }

  let result = fmt
  Object.entries(map).forEach(([key, val]) => {
    result = result.replace(key, val)
  })
  return result
}

/**
 * 相对时间描述（如"3分钟前"）
 * @param {number} timestamp
 * @returns {string}
 */
function timeAgo(timestamp) {
  if (!timestamp) return ''
  const diff = Date.now() - timestamp
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 30) return formatDate(timestamp, 'MM-DD')
  if (days > 0) return days + '天前'
  if (hours > 0) return hours + '小时前'
  if (minutes > 0) return minutes + '分钟前'
  return '刚刚'
}

/**
 * 格式化文件大小
 * @param {number} bytes
 * @returns {string}
 */
function formatSize(bytes) {
  if (!bytes || bytes === 0) return '未知'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let size = bytes
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return size.toFixed(i === 0 ? 0 : 1) + units[i]
}

/**
 * 防抖
 * @param {Function} fn
 * @param {number} delay
 * @returns {Function}
 */
function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

/**
 * 节流
 * @param {Function} fn
 * @param {number} interval
 * @returns {Function}
 */
function throttle(fn, interval = 300) {
  let last = 0
  return function (...args) {
    const now = Date.now()
    if (now - last >= interval) {
      last = now
      fn.apply(this, args)
    }
  }
}

/**
 * 安全读取 Storage（带 try-catch）
 * @param {string} key
 * @param {*} defaultValue
 * @returns {*}
 */
function getStorageSafe(key, defaultValue = null) {
  try {
    const val = wx.getStorageSync(key)
    return val !== '' ? val : defaultValue
  } catch {
    return defaultValue
  }
}

/**
 * 安全写入 Storage
 * @param {string} key
 * @param {*} value
 * @returns {boolean}
 */
function setStorageSafe(key, value) {
  try {
    wx.setStorageSync(key, value)
    return true
  } catch {
    return false
  }
}

/**
 * 显示 Toast 提示（轻提示）
 * @param {string} title
 * @param {'success'|'error'|'none'} [icon='none']
 */
function toast(title, icon = 'none') {
  wx.showToast({ title, icon, duration: 2000 })
}

/**
 * 检查微信基础库版本是否满足要求
 * @param {string} required - 要求版本，如 '2.9.0'
 * @returns {boolean}
 */
function checkSDKVersion(required = '2.9.0') {
  try {
    const sys = wx.getSystemInfoSync()
    const cur = sys.SDKVersion || '0.0.0'
    const curParts = cur.split('.').map(Number)
    const reqParts = required.split('.').map(Number)
    for (let i = 0; i < 3; i++) {
      const cp = curParts[i] || 0
      const rp = reqParts[i] || 0
      if (cp > rp) return true
      if (cp < rp) return false
    }
    return true
  } catch {
    return false
  }
}

/**
 * 获取安全区域 inset（适配刘海屏/挖孔屏）
 * @returns {{ top: number, bottom: number, left: number, right: number }}
 */
function getSafeAreaInsets() {
  try {
    const sys = wx.getSystemInfoSync()
    if (sys.safeArea) {
      const { top, bottom, left, right } = sys.safeArea
      return {
        top,
        bottom: sys.screenHeight - bottom,
        left,
        right: sys.screenWidth - right,
      }
    }
    // fallback: 基于状态栏高度估算
    const statusBarHeight = sys.statusBarHeight || 20
    return {
      top: statusBarHeight,
      bottom: sys.platform === 'ios' ? 34 : 24,
      left: 0,
      right: 0,
    }
  } catch {
    return { top: 20, bottom: 0, left: 0, right: 0 }
  }
}

module.exports = {
  generateId,
  formatDate,
  timeAgo,
  formatSize,
  debounce,
  throttle,
  getStorageSafe,
  setStorageSafe,
  toast,
  checkSDKVersion,
  getSafeAreaInsets,
}
