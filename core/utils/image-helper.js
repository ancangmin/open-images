/**
 * 图片工具函数
 * 
 * 封装微信小程序图片相关 API，提供便捷方法。
 */

/**
 * 从相册选择图片
 * @param {object} [options]
 * @param {number} [options.count=9] - 最多可选数量
 * @param {string} [options.sourceType=['album','camera']]
 * @param {string} [options.sizeType=['compressed']]
 * @returns {Promise<string[]>} 图片临时路径数组
 */
function chooseImage(options = {}) {
  return new Promise((resolve, reject) => {
    wx.chooseImage({
      count: options.count || 9,
      sourceType: options.sourceType || ['album', 'camera'],
      sizeType: options.sizeType || ['compressed'],
      success: (res) => resolve(res.tempFilePaths),
      fail: (err) => reject(new Error(err.errMsg || '选择图片失败')),
    })
  })
}

/**
 * 获取图片信息
 * @param {string} src
 * @returns {Promise<{ width: number, height: number, path: string, orientation: string, type: string }>}
 */
function getImageInfo(src) {
  return new Promise((resolve, reject) => {
    wx.getImageInfo({
      src,
      success: (res) => resolve(res),
      fail: (err) => reject(new Error(err.errMsg || '获取图片信息失败')),
    })
  })
}

/**
 * 压缩图片
 * @param {string} src - 图片路径
 * @param {object} [options]
 * @param {number} [options.quality=80]
 * @returns {Promise<string>} 压缩后路径
 */
function compressImage(src, options = {}) {
  return new Promise((resolve, reject) => {
    wx.compressImage({
      src,
      quality: options.quality || 80,
      success: (res) => resolve(res.tempFilePath),
      fail: (err) => reject(new Error(err.errMsg || '图片压缩失败')),
    })
  })
}

/**
 * 预览图片
 * @param {string|string[]} urls - 图片链接或链接数组
 * @param {number} [current=0] - 当前显示索引
 */
function previewImage(urls, current = 0) {
  const list = Array.isArray(urls) ? urls : [urls]
  wx.previewImage({
    current: list[current] || list[0],
    urls: list,
  })
}

/**
 * 保存图片到相册
 * @param {string} filePath
 * @returns {Promise<void>}
 */
function saveImageToAlbum(filePath) {
  return new Promise((resolve, reject) => {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => resolve(),
      fail: (err) => {
        if (err.errMsg.includes('auth deny') || err.errMsg.includes('fail')) {
          wx.showModal({
            title: '提示',
            content: '需要授权保存到相册',
            success: (res) => {
              if (res.confirm) {
                wx.openSetting()
              }
            },
          })
        }
        reject(new Error(err.errMsg || '保存失败'))
      },
    })
  })
}

/**
 * 从图片路径中提取文件名
 * @param {string} path
 * @returns {string}
 */
function getFileName(path) {
  if (!path) return ''
  const parts = path.split('/')
  return parts[parts.length - 1] || ''
}

/**
 * 获取文件扩展名
 * @param {string} path
 * @returns {string}
 */
function getFileExt(path) {
  const name = getFileName(path)
  const idx = name.lastIndexOf('.')
  return idx > -1 ? name.substring(idx + 1).toLowerCase() : ''
}

/**
 * 降采样图片（用于 Canvas 处理，防止大图 OOM）
 * @param {string} filePath - 原图路径
 * @param {number} [maxDim=1080] - 最大边长
 * @returns {Promise<{ tempFilePath: string, width: number, height: number }>}
 */
async function downsampleImage(filePath, maxDim = 1080) {
  const info = await getImageInfo(filePath)
  const { width, height } = info
  if (width <= maxDim && height <= maxDim) {
    return { tempFilePath: filePath, width, height }
  }
  const ratio = Math.min(maxDim / width, maxDim / height)
  const tw = Math.round(width * ratio)
  const th = Math.round(height * ratio)
  const result = await compressImage(filePath, { quality: 90 })
  return { tempFilePath: result, width: tw, height: th }
}

/**
 * 生成缩略图路径（按比例缩略）
 * @param {string} filePath
 * @param {number} [maxDim=360]
 * @returns {Promise<string>}
 */
function createThumbnail(filePath, maxDim = 360) {
  return new Promise((resolve, reject) => {
    wx.compressImage({
      src: filePath,
      quality: 60,
      success: (res) => resolve(res.tempFilePath),
      fail: (err) => reject(new Error(err.errMsg || '缩略图生成失败')),
    })
  })
}

module.exports = {
  chooseImage,
  getImageInfo,
  compressImage,
  previewImage,
  saveImageToAlbum,
  getFileName,
  getFileExt,
  downsampleImage,
  createThumbnail,
}
