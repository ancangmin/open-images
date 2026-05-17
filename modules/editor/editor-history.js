/**
 * EditorHistory — 编辑历史栈
 * 管理撤销/重做操作，存储 ImageData 快照。
 */
class EditorHistory {
  constructor(maxSteps = 20) {
    this._stack = []
    this._index = -1
    this._maxSteps = maxSteps
  }

  /**
   * 保存当前状态
   * @param {object} imageData - { data: Uint8ClampedArray, width, height }
   */
  push(imageData) {
    this._stack = this._stack.slice(0, this._index + 1)
    this._stack.push(this._clone(imageData))
    if (this._stack.length > this._maxSteps) {
      this._stack.shift()
    }
    this._index = this._stack.length - 1
  }

  /**
   * 撤销
   * @returns {object|null}
   */
  undo() {
    if (this._index > 0) {
      this._index--
      return this._clone(this._stack[this._index])
    }
    return null
  }

  /**
   * 重做
   * @returns {object|null}
   */
  redo() {
    if (this._index < this._stack.length - 1) {
      this._index++
      return this._clone(this._stack[this._index])
    }
    return null
  }

  canUndo() { return this._index > 0 }

  canRedo() { return this._index < this._stack.length - 1 }

  /**
   * 重置历史
   * @param {object} initialSnapshot
   */
  reset(initialSnapshot) {
    this._stack = [this._clone(initialSnapshot)]
    this._index = 0
  }

  clear() {
    this._stack = []
    this._index = -1
  }

  get length() { return this._stack.length }
  get currentIndex() { return this._index }

  /**
   * 克隆 ImageData 对象
   */
  _clone(imageData) {
    if (!imageData) return null
    return {
      data: new Uint8ClampedArray(imageData.data),
      width: imageData.width,
      height: imageData.height,
    }
  }
}

module.exports = EditorHistory
