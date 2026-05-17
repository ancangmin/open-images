/**
 * 文字叠加模块
 * 管理图片上的文字元素：内容、位置、字体、样式。
 */

class TextElement {
  constructor(options = {}) {
    this.id = TextElement._nextId()
    this.content = options.content || '文字'
    this.x = options.x || 50
    this.y = options.y || 50
    this.fontSize = options.fontSize || 48
    this.fontFamily = options.fontFamily || 'sans-serif'
    this.color = options.color || '#ffffff'
    this.opacity = options.opacity || 1
    this.rotation = options.rotation || 0
    this.bold = options.bold || false
    this.shadow = options.shadow !== undefined ? options.shadow : true
  }

  static _nextId() {
    if (!TextElement._counter) TextElement._counter = 0
    return 'text_' + (++TextElement._counter) + '_' + Date.now().toString(36)
  }

  update(props) {
    Object.assign(this, props)
  }

  draw(ctx) {
    ctx.save()
    ctx.globalAlpha = this.opacity
    ctx.font = (this.bold ? 'bold ' : '') + this.fontSize + 'px ' + this.fontFamily
    ctx.fillStyle = this.color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (this.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.5)'
      ctx.shadowBlur = 4
    }
    if (this.rotation) {
      ctx.translate(this.x, this.y)
      ctx.rotate(this.rotation * Math.PI / 180)
      ctx.fillText(this.content, 0, 0)
    } else {
      ctx.fillText(this.content, this.x, this.y)
    }
    ctx.restore()
  }

  toJSON() {
    return { ...this }
  }
}

TextElement.resetCounter = function () { TextElement._counter = 0 }

class TextLayer {
  constructor() {
    this._elements = []
  }

  add(options) {
    const el = new TextElement(options)
    this._elements.push(el)
    return el
  }

  remove(id) {
    const idx = this._elements.findIndex(e => e.id === id)
    if (idx > -1) { this._elements.splice(idx, 1); return true }
    return false
  }

  get(id) {
    return this._elements.find(e => e.id === id) || null
  }

  getAll() {
    return [...this._elements]
  }

  clear() {
    this._elements = []
  }

  drawAll(ctx) {
    for (const el of this._elements) el.draw(ctx)
  }
}

module.exports = { TextElement, TextLayer }
