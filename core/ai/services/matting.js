/**
 * AI 抠图服务
 * 
 * 提供 AI 驱动的图像分割/抠图能力：
 * - 人像抠图 (human)
 * - 产品抠图 (product)
 * - 背景替换
 * 
 * 使用方式：
 *   const ai = require('../../core/ai')
 *   const result = await ai.matting.removeBackground(filePath)
 *   const result = await ai.matting.replaceBackground(filePath, bgPath)
 */

class AIMattingService {
  constructor(provider) {
    this.provider = provider
  }

  /**
   * 移除背景（抠图）
   * @param {string} filePath - 原图路径
   * @param {object} [params]
   * @param {'human'|'product'} [params.type='human'] - 抠图类型
   * @param {boolean} [params.refine=true] - 是否精细边缘
   * @returns {Promise<{ success: boolean, data?: MattingResult, error?: object }>}
   */
  async removeBackground(filePath, params = {}) {
    if (!filePath) {
      return { success: false, error: { code: 'INVALID_PARAMS', message: '图片路径不能为空' } }
    }

    const normalized = {
      type: params.type || 'human',
      refine: params.refine !== undefined ? !!params.refine : true,
    }

    try {
      const result = await this.provider.matting(filePath, normalized)
      return result
    } catch (err) {
      return this.provider._wrapError(err)
    }
  }

  /**
   * 人像抠图（快捷方式）
   * @param {string} filePath
   * @returns {Promise}
   */
  async portraitMatting(filePath) {
    return this.removeBackground(filePath, { type: 'human', refine: true })
  }

  /**
   * 产品抠图（快捷方式）
   * @param {string} filePath
   * @returns {Promise}
   */
  async productMatting(filePath) {
    return this.removeBackground(filePath, { type: 'product', refine: true })
  }

  /**
   * 替换背景
   * @param {string} filePath - 原图（前景）
   * @param {string} bgPath - 新背景图片路径
   * @param {object} [options]
   * @param {'human'|'product'} [options.type='human']
   * @returns {Promise<{ success: boolean, data?: object, error?: object }>}
   */
  async replaceBackground(filePath, bgPath, options = {}) {
    if (!filePath || !bgPath) {
      return {
        success: false,
        error: { code: 'INVALID_PARAMS', message: '原图和背景图路径都不能为空' },
      }
    }

    try {
      // 先抠图
      const mattingResult = await this.removeBackground(filePath, {
        type: options.type || 'human',
        refine: true,
      })

      if (!mattingResult.success) {
        return mattingResult
      }

      // 将前景与背景合成
      const mergedResult = await this._compositeImages(
        mattingResult.data.foregroundPath,
        bgPath,
        mattingResult.data.maskPath
      )

      return mergedResult
    } catch (err) {
      return { success: false, error: { code: 'AI_SERVICE_ERROR', message: err.message } }
    }
  }

  /**
   * 前景 + 背景合成（Canvas 合并）
   * @param {string} foregroundPath
   * @param {string} backgroundPath
   * @param {string} maskPath
   * @returns {Promise<object>}
   */
  async _compositeImages(foregroundPath, backgroundPath, maskPath) {
    // 此处封装 Canvas 合成逻辑
    // 目前 Mock 模式直接返回 foreground
    return {
      success: true,
      data: {
        resultPath: foregroundPath,
      },
    }
  }
}

module.exports = AIMattingService
