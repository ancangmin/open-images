/**
 * AI 增强服务
 * 
 * 提供 AI 驱动的图片画质增强能力：
 * - 超分辨率放大 (superres) — 提升图片分辨率
 * - 降噪 (denoise) — 去除噪点
 * - 去模糊 (deblur) — 改善模糊
 * - 老照片修复 (restore) — 划痕/掉色修复
 * 
 * 使用方式：
 *   const ai = require('../../core/ai')
 *   const result = await ai.enhance.process(filePath, { type: 'superres', scale: 2 })
 */

class AIEnhanceService {
  constructor(provider) {
    this.provider = provider
  }

  /**
   * 增强处理
   * @param {string} filePath - 图片路径
   * @param {object} [params]
   * @param {'superres'|'denoise'|'deblur'|'restore'} [params.type='superres'] - 增强类型
   * @param {number} [params.scale=2] - 放大倍数（仅 superres 有效）
   * @returns {Promise<{ success: boolean, data?: object, error?: object }>}
   */
  async process(filePath, params = {}) {
    if (!filePath) {
      return { success: false, error: { code: 'INVALID_PARAMS', message: '图片路径不能为空' } }
    }

    const validTypes = ['superres', 'denoise', 'deblur', 'restore']
    const type = validTypes.includes(params.type) ? params.type : 'superres'

    const normalized = {
      type,
      scale: this._clamp(params.scale, 2, 4, 2),
    }

    try {
      const result = await this.provider.enhance(filePath, normalized)
      return result
    } catch (err) {
      return this.provider._wrapError(err)
    }
  }

  /**
   * 超分辨率放大
   * @param {string} filePath
   * @param {number} [scale=2] - 2x 或 4x
   * @returns {Promise}
   */
  async superResolution(filePath, scale = 2) {
    return this.process(filePath, { type: 'superres', scale })
  }

  /**
   * 降噪
   * @param {string} filePath
   * @returns {Promise}
   */
  async denoise(filePath) {
    return this.process(filePath, { type: 'denoise' })
  }

  /**
   * 去模糊
   * @param {string} filePath
   * @returns {Promise}
   */
  async deblur(filePath) {
    return this.process(filePath, { type: 'deblur' })
  }

  /**
   * 老照片修复
   * @param {string} filePath
   * @returns {Promise}
   */
  async restore(filePath) {
    return this.process(filePath, { type: 'restore' })
  }

  /**
   * 获取增强类型的中文名称
   * @param {string} type
   * @returns {string}
   */
  getTypeLabel(type) {
    const labels = {
      superres: '超分辨率放大',
      denoise: '降噪',
      deblur: '去模糊/去雾',
      restore: '老照片修复',
    }
    return labels[type] || '未知'
  }

  _clamp(value, min, max, defaultValue) {
    if (value === undefined || value === null || isNaN(value)) return defaultValue
    return Math.max(min, Math.min(max, Number(value)))
  }
}

module.exports = AIEnhanceService
