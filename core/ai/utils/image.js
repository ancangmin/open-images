/**
 * AI 模块图片处理工具
 * 
 * 提供图片编解码、压缩、格式转换等底层能力，
 * 供 AI Provider 和 AI Service 内部使用。
 */

/**
 * 从本地图片路径读取像素数据
 * 使用 Canvas 2D 将图片绘制到画布后读取 ImageData
 * 
 * @param {string} filePath - 图片本地路径
 * @param {number} [maxWidth=1024] - 最大宽度（超出的会缩放）
 * @returns {Promise<{ data: Uint8ClampedArray, width: number, height: number }>}
 */
function readImageData(filePath, maxWidth = 1024) {
  return new Promise((resolve, reject) => {
    wx.getImageInfo({
      src: filePath,
      success: (info) => {
        const { width, height } = info
        let drawWidth = width
        let drawHeight = height

        // 缩放至最大尺寸以内
        if (width > maxWidth || height > maxWidth) {
          if (width >= height) {
            drawWidth = maxWidth
            drawHeight = Math.round((height / width) * maxWidth)
          } else {
            drawHeight = maxWidth
            drawWidth = Math.round((width / height) * maxWidth)
          }
        }

        const canvasId = '_ai_utils_canvas'
        const query = wx.createSelectorQuery()

        // 尝试用 Canvas 2D（新接口）
        try {
          const _drawAndRead = () => {
            const ctx = wx.createCanvasContext(canvasId)
            ctx.drawImage(filePath, 0, 0, drawWidth, drawHeight)
            ctx.draw(false, () => {
              setTimeout(() => {
                wx.canvasGetImageData({
                  canvasId,
                  x: 0,
                  y: 0,
                  width: drawWidth,
                  height: drawHeight,
                  success: (res) => {
                    resolve({
                      data: res.data,
                      width: drawWidth,
                      height: drawHeight,
                    })
                  },
                  fail: (err) => {
                    reject(new Error(`读取像素数据失败: ${err.errMsg}`))
                  },
                })
              }, 100) // 等待 Canvas 渲染
            })
          }

          _drawAndRead()
        } catch (e) {
          reject(new Error(`Canvas 操作失败: ${e.message}`))
        }
      },
      fail: (err) => {
        reject(new Error(`读取图片信息失败: ${err.errMsg}`))
      },
    })
  })
}

/**
 * 将 ImageData 写入临时图片文件
 * 
 * @param {Uint8ClampedArray} data - 像素数据
 * @param {number} width - 宽度
 * @param {number} height - 高度
 * @param {string} [canvasId='_ai_output_canvas'] 
 * @returns {Promise<string>} 临时文件路径
 */
function writeImageData(data, width, height, canvasId = '_ai_output_canvas') {
  return new Promise((resolve, reject) => {
    try {
      wx.canvasPutImageData({
        canvasId,
        x: 0,
        y: 0,
        width,
        height,
        data,
        success: () => {
          // 将 Canvas 导出为图片
          setTimeout(() => {
            wx.canvasToTempFilePath({
              canvasId,
              x: 0,
              y: 0,
              width,
              height,
              destWidth: width,
              destHeight: height,
              fileType: 'png',
              success: (res) => {
                resolve(res.tempFilePath)
              },
              fail: (err) => {
                reject(new Error(`导出图片失败: ${err.errMsg}`))
              },
            })
          }, 100)
        },
        fail: (err) => {
          reject(new Error(`写入像素数据失败: ${err.errMsg}`))
        },
      })
    } catch (e) {
      reject(new Error(`Canvas 写入操作失败: ${e.message}`))
    }
  })
}

/**
 * 图片压缩
 * 
 * @param {string} filePath - 原图路径
 * @param {object} [options]
 * @param {number} [options.quality=80] - 压缩质量 0-100
 * @param {number} [options.maxWidth=1920] - 最大宽度
 * @param {number} [options.maxHeight=1920] - 最大高度
 * @returns {Promise<string>} 压缩后路径
 */
function compressImage(filePath, options = {}) {
  const { quality = 80, maxWidth = 1920, maxHeight = 1920 } = options

  return new Promise((resolve, reject) => {
    wx.compressImage({
      src: filePath,
      quality,
      maxWidth,
      maxHeight,
      success: (res) => resolve(res.tempFilePath),
      fail: (err) => reject(new Error(`图片压缩失败: ${err.errMsg}`)),
    })
  })
}

/**
 * 将图片转为 Base64
 * 注意：小程序中 base64 较大时可能性能不佳
 * 
 * @param {string} filePath 
 * @returns {Promise<string>} base64 字符串
 */
function fileToBase64(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'base64',
      success: (res) => resolve(res.data),
      fail: (err) => reject(new Error(`读取文件失败: ${err.errMsg}`)),
    })
  })
}

/**
 * 获取图片信息（宽度、高度、类型等）
 * 
 * @param {string} filePath
 * @returns {Promise<{ width: number, height: number, type: string, orientation: string }>}
 */
function getImageInfo(filePath) {
  return new Promise((resolve, reject) => {
    wx.getImageInfo({
      src: filePath,
      success: resolve,
      fail: (err) => reject(new Error(`获取图片信息失败: ${err.errMsg}`)),
    })
  })
}

/**
 * 生成一个随机 ID
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8)
}

module.exports = {
  readImageData,
  writeImageData,
  compressImage,
  fileToBase64,
  getImageInfo,
  generateId,
}
