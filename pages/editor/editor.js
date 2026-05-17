/**
 * 图片编辑页面
 * 集成 FilterEngine + 滤镜/调色/裁剪/文字/涂鸦 所有编辑能力。
 */
const FilterEngine = require('../../modules/editor/filter-engine')
const kernels = require('../../modules/editor/filters/kernels')
const presets = require('../../modules/editor/filters/presets')
const adjusts = require('../../modules/editor/adjust/adjusts')
const cropModule = require('../../modules/editor/crop/crop')
const { TextLayer } = require('../../modules/editor/text/text')
const { DoodleLayer, DoodleBrush } = require('../../modules/editor/doodle/doodle')
const imageHelper = require('../../core/utils/image-helper')
const util = require('../../core/utils/util')

// 注册调色内核
const adjustKernelMap = {
  brightness: kernels.brightness,
  contrast: kernels.contrast,
  saturation: kernels.saturation,
  exposure: kernels.exposure,
  temperature: kernels.temperature,
  tint: kernels.tint,
  highlights: kernels.highlights,
  shadows: kernels.shadows,
  vibrance: kernels.vibrance,
  sharpen: kernels.sharpen,
  vignette: kernels.vignette,
}
Object.entries(adjustKernelMap).forEach(([name, fn]) => {
  FilterEngine.registerAdjustKernel(name, fn)
})

// 注册预设滤镜
presets.getPresetList().forEach(p => {
  const preset = presets.getPreset(p.name)
  if (preset) FilterEngine.registerPreset(p.name, preset)
})

Page({
  data: {
    imagePath: null,
    engineReady: false,
    activeTool: null,

    tools: [
      { id: 'filter', icon: '\uD83C\uDFA8', text: '\u6EE4\u955C' },
      { id: 'adjust', icon: '\u2600', text: '\u8C03\u8272' },
      { id: 'crop', icon: '\u2702', text: '\u88C1\u526A' },
      { id: 'text', icon: 'T', text: '\u6587\u5B57' },
      { id: 'doodle', icon: '\u270F', text: '\u6D82\u9E26' },
    ],

    // 滤镜
    presetFilters: presets.getPresetList(),
    activePreset: null,

    // 调色
    adjustParams: adjusts.getParamDefs(),
    adjustValues: {},

    // 裁剪
    cropRatios: cropModule.getCropRatios(),
    activeCropRatio: 'free',

    // 文字
    textContent: '',
    textColor: '#ffffff',
    textFontSize: 48,

    // 涂鸦
    brushColor: '#ff0000',
    brushSize: 8,
    doodleMode: 'pen',

    // 历史
    canUndo: false,
    canRedo: false,
  },

  onLoad(options) {
    if (options.imagePath) {
      this.initEditor(options.imagePath)
    }
  },

  async initEditor(filePath) {
    wx.showLoading({ title: '加载中...' })
    try {
      this._engine = new FilterEngine({ displayCanvasId: 'editorCanvas' })
      await this._engine.loadImage(filePath)
      this.setData({
        imagePath: filePath,
        engineReady: true,
        canUndo: false,
        canRedo: false,
      })
      this._textLayer = new TextLayer()
      this._doodleLayer = new DoodleLayer()
      wx.hideLoading()
    } catch (err) {
      wx.hideLoading()
      util.toast('图片加载失败')
    }
  },

  onSelectImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => this.initEditor(res.tempFilePaths[0]),
    })
  },

  // =========== 工具切换 ===========

  onToolSelect(e) {
    const { id } = e.currentTarget.dataset
    if (!this.data.engineReady) {
      util.toast('请先选择一张照片')
      return
    }
    this.setData({ activeTool: this.data.activeTool === id ? null : id })
  },

  // =========== 滤镜 ===========

  onPresetTap(e) {
    if (!this._engine) return
    const { name } = e.currentTarget.dataset
    this._engine.applyPresetFilter(name)
    this.setData({
      activePreset: name,
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  // =========== 调色 ===========

  onAdjustChange(e) {
    if (!this._engine) return
    const { param } = e.currentTarget.dataset
    const { value } = e.detail
    this.data.adjustValues[param] = value
    this.setData({ adjustValues: this.data.adjustValues })
    this._engine.setAdjustParams(this.data.adjustValues)
    this.setData({
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  onResetAdjust() {
    if (!this._engine) return
    this._engine.resetAdjust()
    this.setData({
      adjustValues: {},
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  // =========== 裁剪 ===========

  onCropRatioSelect(e) {
    const { id } = e.currentTarget.dataset
    this.setData({ activeCropRatio: id })
  },

  onApplyCrop() {
    if (!this._engine) return
    wx.showLoading({ title: '裁剪中...' })
    const w = this._engine._displayWidth
    const h = this._engine._displayHeight
    const ratio = cropModule.getRatio(this.data.activeCropRatio)
    let cw = w * 0.9
    let ch = h * 0.9
    if (ratio) {
      if (cw / ch > ratio) cw = ch * ratio
      else ch = cw / ratio
    }
    this._engine.applyCrop({
      x: Math.round((w - cw) / 2),
      y: Math.round((h - ch) / 2),
      width: Math.round(cw),
      height: Math.round(ch),
    })
    this.setData({
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
    wx.hideLoading()
    util.toast('已裁剪', 'success')
  },

  onRotate(e) {
    if (!this._engine) return
    this._engine.rotate(parseInt(e.currentTarget.dataset.deg))
    this.setData({
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  onFlip(e) {
    if (!this._engine) return
    const { dir } = e.currentTarget.dataset
    if (dir === 'h') this._engine.flipHorizontal()
    else this._engine.flipVertical()
    this.setData({
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  // =========== 文字 ===========

  onTextInput(e) {
    this.setData({ textContent: e.detail.value })
  },

  onAddText() {
    if (!this._engine || !this.data.textContent) return
    this._textLayer.add({
      content: this.data.textContent,
      fontSize: this.data.textFontSize,
      color: this.data.textColor,
      x: this._engine._displayWidth / 2,
      y: this._engine._displayHeight / 2,
    })
    this._engine.applyDraw((ctx) => {
      this._textLayer.drawAll(ctx)
    })
    this.setData({
      textContent: '',
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  onTextColorChange(e) {
    this.setData({ textColor: e.detail.value || '#ffffff' })
  },

  onTextFontSizeChange(e) {
    this.setData({ textFontSize: parseInt(e.detail.value) || 48 })
  },

  // =========== 涂鸦 ===========

  onBrushColorChange(e) {
    this.setData({ brushColor: e.detail.value || '#ff0000' })
  },

  onBrushSizeChange(e) {
    this.setData({ brushSize: parseInt(e.detail.value) || 8 })
  },

  onDoodleModeChange(e) {
    this.setData({ doodleMode: e.currentTarget.dataset.mode })
  },

  onCanvasTouchStart(e) {
    if (!this._engine || this.data.activeTool !== 'doodle') return
    const touch = e.touches[0]
    this._isDrawing = true
    this._currentStroke = this._doodleLayer.startStroke({
      color: this.data.brushColor,
      size: this.data.brushSize,
      type: this.data.doodleMode,
    })
    this._currentStroke.addPoint(touch.x, touch.y)

    if (this.data.doodleMode === 'mosaic') {
      const DoodleMosaicBrush = require('../../modules/editor/doodle/doodle').DoodleMosaicBrush
      const brush = new DoodleMosaicBrush({ blockSize: 12 })
      this._engine.applyDraw((ctx) => {
        brush.applyBlock(ctx, touch.x, touch.y, this._engine._currentData)
      })
    } else {
      const brush = new DoodleBrush({ color: this.data.brushColor, size: this.data.brushSize })
      this._engine.applyDraw((ctx) => brush.beginPath(ctx, touch.x, touch.y))
    }
  },

  onCanvasTouchMove(e) {
    if (!this._isDrawing || !this._engine) return
    const touch = e.touches[0]
    this._currentStroke.addPoint(touch.x, touch.y)

    if (this.data.doodleMode === 'mosaic') {
      const DoodleMosaicBrush = require('../../modules/editor/doodle/doodle').DoodleMosaicBrush
      const brush = new DoodleMosaicBrush({ blockSize: 12 })
      this._engine.applyDraw((ctx) => {
        brush.applyBlock(ctx, touch.x, touch.y, this._engine._currentData)
      })
    } else {
      const brush = new DoodleBrush({ color: this.data.brushColor, size: this.data.brushSize })
      this._engine.applyDraw((ctx) => brush.continuePath(ctx, touch.x, touch.y))
    }
  },

  onCanvasTouchEnd() {
    this._isDrawing = false
    if (this._engine) {
      this.setData({
        canUndo: this._engine.canUndo(),
        canRedo: this._engine.canRedo(),
      })
    }
  },

  // =========== 撤销/重做 ===========

  onUndo() {
    if (!this._engine) return
    this._engine.undo()
    this.setData({
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  onRedo() {
    if (!this._engine) return
    this._engine.redo()
    this.setData({
      canUndo: this._engine.canUndo(),
      canRedo: this._engine.canRedo(),
    })
  },

  // =========== 保存/取消 ===========

  async onSave() {
    if (!this._engine) return
    wx.showLoading({ title: '保存中...' })
    try {
      const tempPath = await this._engine.exportToFile()
      wx.hideLoading()
      wx.showModal({
        title: '保存成功',
        content: '编辑后的照片已生成',
        confirmText: '保存到相册',
        cancelText: '返回',
        success: (res) => {
          if (res.confirm) {
            imageHelper.saveImageToAlbum(tempPath)
              .then(() => util.toast('已保存到相册', 'success'))
              .catch(() => util.toast('保存失败'))
          }
        },
      })
    } catch (err) {
      wx.hideLoading()
      util.toast('保存失败')
    }
  },

  onCancel() {
    if (this._engine) {
      this._engine.reset()
      this.setData({
        activeTool: null,
        activePreset: null,
        adjustValues: {},
        canUndo: false,
        canRedo: false,
      })
      this._textLayer.clear()
      this._doodleLayer.clear()
    }
  },

  onBack() {
    if (this._engine) {
      this._engine.destroy()
      this._engine = null
    }
    wx.navigateBack()
  },

  onUnload() {
    if (this._engine) {
      this._engine.destroy()
      this._engine = null
    }
  },
})
