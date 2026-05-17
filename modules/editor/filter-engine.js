/**
 * FilterEngine — Canvas 2D 滤镜引擎
 *
 * 三层 Canvas 架构：
 * - display canvas（用户可见）
 * - working ImageData（处理中数据）
 * - original ImageData（原始备份，用于重建）
 *
 * 支持：滤镜、调色、裁剪、撤销/重做
 */
const EditorHistory = require('./editor-history')

class FilterEngine {
  constructor(options = {}) {
    this.displayCanvasId = options.displayCanvasId || 'editorCanvas'
    this._canvas = null
    this._ctx = null
    this._initialized = false

    this._originalData = null  // { data, width, height }
    this._currentData = null
    this._displayWidth = 0
    this._displayHeight = 0
    this._imagePath = ''

    this._history = new EditorHistory(20)
    this._adjustParams = {}
    this._presetFilters = {}

    // 渲染优化
    this._renderPending = false
    this._destroyed = false
  }

  /**
   * 初始化 Canvas 上下文
   */
  async initialize() {
    if (this._initialized) return
    return new Promise((resolve, reject) => {
      const query = wx.createSelectorQuery()
      query.select('#' + this.displayCanvasId)
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0]) {
            reject(new Error('Canvas 未找到，请确保 canvas-id=' + this.displayCanvasId))
            return
          }
          const canvas = res[0].node
          this._canvas = canvas
          this._ctx = canvas.getContext('2d')
          this._initialized = true
          resolve()
        })
    })
  }

  /**
   * 加载图片
   * @param {string} filePath
   */
  async loadImage(filePath) {
    if (!this._initialized) await this.initialize()

    const info = await this._getImageInfo(filePath)
    const maxDim = 1080
    let w = info.width
    let h = info.height
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h)
      w = Math.round(w * ratio)
      h = Math.round(h * ratio)
    }

    this._displayWidth = w
    this._displayHeight = h
    this._imagePath = filePath

    return new Promise((resolve, reject) => {
      const img = this._canvas.createImage()
      img.onload = () => {
        this._canvas.width = w
        this._canvas.height = h
        this._ctx.drawImage(img, 0, 0, w, h)

        this._originalData = this._getImageData()
        this._currentData = this._cloneData(this._originalData)
        this._history.reset(this._originalData)
        this._adjustParams = {}
        resolve()
      }
      img.onerror = () => reject(new Error('图片加载失败'))
      img.src = filePath
    })
  }

  /**
   * 应用预设滤镜
   * @param {string} name
   */
  applyPresetFilter(name) {
    const preset = this._presetFilters[name]
    if (!preset) return false

    let data = this._cloneData(this._getImageData())
    for (const step of preset.steps) {
      data = step.kernel(data, step.params || {})
    }
    this._putImageData(data)
    this._currentData = this._cloneData(data)
    this._history.push(this._cloneData(data))
    return true
  }

  /**
   * RAF 驱动的异步渲染请求（防抖：多次调用只执行最后一帧）
   */
  _requestRender() {
    if (this._renderPending || this._destroyed) return
    this._renderPending = true
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => {
        this._renderPending = false
        if (!this._destroyed) this._rebuild()
      })
    } else {
      // 低版本基础库降级
      setTimeout(() => {
        this._renderPending = false
        if (!this._destroyed) this._rebuild()
      }, 16)
    }
  }

  /**
   * 设置调色参数并重建（RAF 防抖）
   * @param {object} params - { brightness: 20, contrast: 10, ... }
   */
  setAdjustParams(params) {
    Object.assign(this._adjustParams, params)
    this._requestRender()
  }

  /**
   * 重置调色
   */
  resetAdjust() {
    this._adjustParams = {}
    this._rebuild()
  }

  /**
   * 从原始数据 + 调色参数重建
   */
  _rebuild() {
    if (!this._originalData || this._destroyed) return
    let data = this._cloneData(this._originalData)

    const order = ['exposure', 'brightness', 'contrast', 'saturation', 'temperature', 'tint', 'highlights', 'shadows', 'vibrance', 'sharpen', 'vignette']
    for (const key of order) {
      const val = this._adjustParams[key]
      if (val !== undefined && val !== 0 && this._adjustKernels[key]) {
        data = this._adjustKernels[key](data, val)
      }
    }

    this._putImageData(data)
    this._currentData = this._cloneData(data)
    this._history.push(this._cloneData(data))
    this._renderPending = false
  }

  /**
   * 裁剪
   * @param {object} rect - { x, y, width, height } 绝对像素
   */
  applyCrop(rect) {
    if (!this._initialized) return
    const { x, y, width, height } = rect
    if (width <= 0 || height <= 0) return

    const src = this._getImageData()
    const dst = this._createImageData(width, height)

    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const sx = x + col
        const sy = y + row
        if (sx >= 0 && sx < src.width && sy >= 0 && sy < src.height) {
          const si = (sy * src.width + sx) * 4
          const di = (row * width + col) * 4
          dst.data[di] = src.data[si]
          dst.data[di + 1] = src.data[si + 1]
          dst.data[di + 2] = src.data[si + 2]
          dst.data[di + 3] = src.data[si + 3]
        }
      }
    }

    this._displayWidth = width
    this._displayHeight = height
    this._canvas.width = width
    this._canvas.height = height
    this._putImageData(dst)
    this._originalData = this._cloneData(dst)
    this._currentData = this._cloneData(dst)
    this._history.reset(dst)
    this._adjustParams = {}
  }

  /**
   * 旋转
   * @param {number} deg - 90/180/270
   */
  rotate(deg) {
    if (!this._initialized) return
    const src = this._getImageData()
    let dst

    if (deg === 180) {
      dst = this._createImageData(src.width, src.height)
      for (let i = 0; i < src.data.length; i += 4) {
        const di = src.data.length - 4 - i
        dst.data[di] = src.data[i]
        dst.data[di + 1] = src.data[i + 1]
        dst.data[di + 2] = src.data[i + 2]
        dst.data[di + 3] = src.data[i + 3]
      }
    } else if (deg === 90) {
      dst = this._createImageData(src.height, src.width)
      for (let y = 0; y < src.height; y++) {
        for (let x = 0; x < src.width; x++) {
          const si = (y * src.width + x) * 4
          const di = (x * dst.width + (src.height - 1 - y)) * 4
          dst.data[di] = src.data[si]
          dst.data[di + 1] = src.data[si + 1]
          dst.data[di + 2] = src.data[si + 2]
          dst.data[di + 3] = src.data[si + 3]
        }
      }
    } else if (deg === 270) {
      dst = this._createImageData(src.height, src.width)
      for (let y = 0; y < src.height; y++) {
        for (let x = 0; x < src.width; x++) {
          const si = (y * src.width + x) * 4
          const di = ((src.width - 1 - x) * dst.width + y) * 4
          dst.data[di] = src.data[si]
          dst.data[di + 1] = src.data[si + 1]
          dst.data[di + 2] = src.data[si + 2]
          dst.data[di + 3] = src.data[si + 3]
        }
      }
    }

    if (dst) {
      this._displayWidth = dst.width
      this._displayHeight = dst.height
      this._canvas.width = dst.width
      this._canvas.height = dst.height
      this._putImageData(dst)
      this._originalData = this._cloneData(dst)
      this._currentData = this._cloneData(dst)
      this._history.reset(dst)
      this._adjustParams = {}
    }
  }

  /**
   * 水平翻转
   */
  flipHorizontal() {
    if (!this._initialized) return
    const src = this._getImageData()
    const dst = this._cloneData(src)
    const w = src.width
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < w / 2; x++) {
        const i1 = (y * w + x) * 4
        const i2 = (y * w + (w - 1 - x)) * 4
        for (let c = 0; c < 4; c++) {
          const tmp = dst.data[i1 + c]
          dst.data[i1 + c] = dst.data[i2 + c]
          dst.data[i2 + c] = tmp
        }
      }
    }
    this._putImageData(dst)
    this._originalData = this._cloneData(dst)
    this._currentData = this._cloneData(dst)
    this._history.reset(dst)
  }

  /**
   * 垂直翻转
   */
  flipVertical() {
    if (!this._initialized) return
    const src = this._getImageData()
    const dst = this._cloneData(src)
    const w = src.width
    for (let y = 0; y < src.height / 2; y++) {
      for (let x = 0; x < w; x++) {
        const i1 = (y * w + x) * 4
        const i2 = ((src.height - 1 - y) * w + x) * 4
        for (let c = 0; c < 4; c++) {
          const tmp = dst.data[i1 + c]
          dst.data[i1 + c] = dst.data[i2 + c]
          dst.data[i2 + c] = tmp
        }
      }
    }
    this._putImageData(dst)
    this._originalData = this._cloneData(dst)
    this._currentData = this._cloneData(dst)
    this._history.reset(dst)
  }

  /**
   * 在 canvas 上执行绘制函数（文字/涂鸦等）
   * @param {Function} drawFn - (ctx) => void
   */
  applyDraw(drawFn) {
    if (!this._initialized) return
    this._currentData = this._cloneData(this._getImageData())
    drawFn(this._ctx)
    this._history.push(this._cloneData(this._getImageData()))
  }

  // =========== 撤销/重做 ===========

  undo() {
    const snapshot = this._history.undo()
    if (snapshot) {
      // 需要调整 canvas 尺寸以匹配历史快照
      if (snapshot.width !== this._displayWidth || snapshot.height !== this._displayHeight) {
        this._displayWidth = snapshot.width
        this._displayHeight = snapshot.height
        this._canvas.width = snapshot.width
        this._canvas.height = snapshot.height
      }
      this._putImageData(snapshot)
      this._currentData = this._cloneData(snapshot)
    }
  }

  redo() {
    const snapshot = this._history.redo()
    if (snapshot) {
      if (snapshot.width !== this._displayWidth || snapshot.height !== this._displayHeight) {
        this._displayWidth = snapshot.width
        this._displayHeight = snapshot.height
        this._canvas.width = snapshot.width
        this._canvas.height = snapshot.height
      }
      this._putImageData(snapshot)
      this._currentData = this._cloneData(snapshot)
    }
  }

  canUndo() { return this._history.canUndo() }
  canRedo() { return this._history.canRedo() }

  /**
   * 重置到原始状态
   */
  reset() {
    if (!this._originalData) return
    this._adjustParams = {}
    if (this._originalData.width !== this._displayWidth || this._originalData.height !== this._displayHeight) {
      this._displayWidth = this._originalData.width
      this._displayHeight = this._originalData.height
      this._canvas.width = this._originalData.width
      this._canvas.height = this._originalData.height
    }
    const data = this._cloneData(this._originalData)
    this._putImageData(data)
    this._currentData = this._cloneData(data)
    this._history.reset(data)
  }

  /**
   * 导出为临时文件
   * @returns {Promise<string>}
   */
  exportToFile() {
    return new Promise((resolve, reject) => {
      wx.canvasToTempFilePath({
        canvas: this._canvas,
        x: 0,
        y: 0,
        width: this._displayWidth,
        height: this._displayHeight,
        destWidth: this._displayWidth,
        destHeight: this._displayHeight,
        fileType: 'png',
        quality: 1,
        success: (res) => resolve(res.tempFilePath),
        fail: (err) => reject(new Error(err.errMsg || '导出失败')),
      })
    })
  }

  /**
   * 获取当前 canvas 的图片路径（用于 UI 显示）
   * @returns {Promise<string>}
   */
  getSnapshotPath() {
    return this.exportToFile()
  }

  /**
   * 释放资源
   */
  destroy() {
    this._destroyed = true
    this._renderPending = false
    this._history.clear()
    this._originalData = null
    this._currentData = null
    if (this._canvas) {
      this._canvas.width = 0
      this._canvas.height = 0
    }
    this._canvas = null
    this._ctx = null
    this._initialized = false
  }

  // =========== 内部方法 ===========

  _getImageData() {
    return this._ctx.getImageData(0, 0, this._displayWidth, this._displayHeight)
  }

  _putImageData(data) {
    this._ctx.putImageData(data, 0, 0)
  }

  _createImageData(width, height) {
    return {
      data: new Uint8ClampedArray(width * height * 4),
      width,
      height,
    }
  }

  _cloneData(src) {
    const dst = this._createImageData(src.width, src.height)
    dst.data.set(src.data)
    return dst
  }

  _getImageInfo(filePath) {
    return new Promise((resolve, reject) => {
      wx.getImageInfo({
        src: filePath,
        success: resolve,
        fail: () => reject(new Error('获取图片信息失败')),
      })
    })
  }
}

// 调色内核映射（由外部模块注册）
FilterEngine.prototype._adjustKernels = {}

FilterEngine.registerAdjustKernel = function (name, fn) {
  FilterEngine.prototype._adjustKernels[name] = fn
}

// 预设滤镜仓库
FilterEngine.registerPreset = function (name, preset) {
  if (!FilterEngine.prototype._presetFilters) {
    FilterEngine.prototype._presetFilters = {}
  }
  FilterEngine.prototype._presetFilters[name] = preset
}

module.exports = FilterEngine
