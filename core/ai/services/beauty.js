/**
 * AI 美颜服务
 * 
 * 提供 AI 驱动的美颜能力：
 * - 磨皮 (skinSmooth)
 * - 肤色调整 (skinTone)
 * - 祛痘 (removeBlemish)
 * - 瘦脸 (thinFace)
 * - 大眼 (bigEyes)
 * 
 * 使用方式：
 *   const ai = require('../../core/ai')
 *   const result = await ai.beauty.process(filePath, { skinSmooth: 70 })
 */

class AIBeautyService {
  constructor(provider) {
    this.provider = provider
  }

  /**
   * 美颜处理
   * @param {string} filePath - 图片路径
   * @param {object} [params]
   * @param {number} [params.skinSmooth=50] - 磨皮 0-100
   * @param {number} [params.skinTone=50] - 肤色 0-100（0=冷调，50=自然，100=暖调）
   * @param {boolean} [params.removeBlemish=true] - 祛痘
   * @param {number} [params.thinFace=0] - 瘦脸 0-100
   * @param {number} [params.bigEyes=0] - 大眼 0-100
   * @returns {Promise<{ success: boolean, data?: object, error?: object }>}
   */
  async process(filePath, params = {}) {
    if (!filePath) {
      return { success: false, error: { code: 'INVALID_PARAMS', message: '图片路径不能为空' } }
    }

    // 参数校验与归一化
    const normalized = this._normalizeParams(params)

    try {
      const result = await this.provider.beautify(filePath, normalized)
      return result
    } catch (err) {
      return this.provider._wrapError(err)
    }
  }

  /**
   * 一键美颜（使用推荐默认值）
   * @param {string} filePath
   * @returns {Promise<{ success: boolean, data?: object, error?: object }>}
   */
  async quickBeauty(filePath) {
    return this.process(filePath, {
      skinSmooth: 60,
      skinTone: 50,
      removeBlemish: true,
      thinFace: 20,
      bigEyes: 15,
    })
  }

  /**
   * 自然美颜（轻微处理，保留质感）
   * @param {string} filePath
   * @returns {Promise<{ success: boolean, data?: object, error?: object }>}
   */
  async naturalBeauty(filePath) {
    return this.process(filePath, {
      skinSmooth: 35,
      skinTone: 50,
      removeBlemish: true,
      thinFace: 0,
      bigEyes: 0,
    })
  }

  /**
   * 参数归一化校验
   * @param {object} params
   * @returns {object}
   */
  _normalizeParams(params) {
    return {
      skinSmooth: this._clamp(params.skinSmooth, 0, 100, 50),
      skinTone: this._clamp(params.skinTone, 0, 100, 50),
      removeBlemish: params.removeBlemish !== undefined ? !!params.removeBlemish : true,
      thinFace: this._clamp(params.thinFace, 0, 100, 0),
      bigEyes: this._clamp(params.bigEyes, 0, 100, 0),
    }
  }

  /**
   * 数值裁剪
   */
  _clamp(value, min, max, defaultValue = min) {
    if (value === undefined || value === null || isNaN(value)) return defaultValue
    return Math.max(min, Math.min(max, Number(value)))
  }
}

module.exports = AIBeautyService
