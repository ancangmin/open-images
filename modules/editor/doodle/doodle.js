/**
 * 涂鸦绘制模块
 * 管理画笔路径、马赛克笔刷、绘制回放。
 */

class DoodleBrush {
  constructor(options = {}) {
    this.color = options.color || '#ff0000'
    this.size = options.size || 8
    this.opacity = options.opacity || 1
    this.type = options.type || 'pen'
  }

  beginPath(ctx, x, y) {
    ctx.save()
    ctx.globalAlpha = this.opacity
    ctx.strokeStyle = this.color
    ctx.lineWidth = this.size
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  continuePath(ctx, x, y) {
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  endPath(ctx) {
    ctx.restore()
  }
}

class DoodleMosaicBrush {
  constructor(options = {}) {
    this.blockSize = options.blockSize || 12
  }

  applyBlock(ctx, x, y, sourceData) {
    const bs = this.blockSize
    const bx = Math.floor(x / bs) * bs
    const by = Math.floor(y / bs) * bs
    const cx = Math.min(bx + Math.floor(bs / 2), sourceData.width - 1)
    const cy = Math.min(by + Math.floor(bs / 2), sourceData.height - 1)
    const idx = (cy * sourceData.width + cx) * 4
    const r = sourceData.data[idx]
    const g = sourceData.data[idx + 1]
    const b = sourceData.data[idx + 2]
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(bx, by, bs, bs)
  }
}

class DoodleStroke {
  constructor(options = {}) {
    this.points = options.points || []
    this.color = options.color || '#ff0000'
    this.size = options.size || 8
    this.opacity = options.opacity || 1
    this.type = options.type || 'pen'
    this.timestamp = Date.now()
  }

  addPoint(x, y) {
    this.points.push({ x, y })
  }

  replay(ctx) {
    if (this.points.length < 2) return
    ctx.save()
    ctx.globalAlpha = this.opacity
    ctx.strokeStyle = this.color
    ctx.lineWidth = this.size
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(this.points[0].x, this.points[0].y)
    for (let i = 1; i < this.points.length; i++) {
      ctx.lineTo(this.points[i].x, this.points[i].y)
    }
    ctx.stroke()
    ctx.restore()
  }
}

class DoodleLayer {
  constructor() {
    this._strokes = []
  }

  startStroke(options) {
    const stroke = new DoodleStroke(options)
    this._strokes.push(stroke)
    return stroke
  }

  getAllStrokes() {
    return [...this._strokes]
  }

  undo() {
    return this._strokes.pop() || null
  }

  clear() {
    this._strokes = []
  }

  replayAll(ctx) {
    for (const stroke of this._strokes) stroke.replay(ctx)
  }
}

module.exports = { DoodleBrush, DoodleMosaicBrush, DoodleStroke, DoodleLayer }
