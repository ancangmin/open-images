/**
 * AI 评分服务
 * 
 * 为照片提供 AI 自动评分功能，支持：
 * - 美学评分（1-100 分，映射到 1-5 星级）
 * - 构图分析
 * - 内容识别与标签
 * - 画质评估
 * 
 * 使用方式：
 *   const ai = require('../../core/ai')
 *   const result = await ai.rating.analyze(filePath)
 *   const star = ai.rating.toStarRating(result.aestheticScore)
 */

class AIScoringService {
  constructor(provider) {
    this.provider = provider
  }

  /**
   * 分析图片各项指标
   * @param {string} filePath - 图片路径
   * @param {object} [options]
   * @param {boolean} [options.includeFaces=true] - 是否识别人脸
   * @param {boolean} [options.includeLabels=true] - 是否识别内容标签
   * @returns {Promise<{ success: boolean, data?: AnalysisResult, error?: object }>}
   */
  async analyze(filePath, options = {}) {
    if (!filePath) {
      return { success: false, error: { code: 'INVALID_PARAMS', message: '图片路径不能为空' } }
    }

    try {
      const result = await this.provider.analyze(filePath, options)
      return result
    } catch (err) {
      return this.provider._wrapError(err)
    }
  }

  /**
   * 快速获取星级评分（最常用接口）
   * @param {string} filePath
   * @returns {Promise<{ success: boolean, star?: number, score?: number }>}
   */
  async getStarRating(filePath) {
    const result = await this.analyze(filePath, {
      includeFaces: false,
      includeLabels: false,
    })

    if (!result.success) {
      return result
    }

    return {
      success: true,
      star: this.toStarRating(result.data.aestheticScore),
      score: result.data.aestheticScore,
    }
  }

  /**
   * 批量分析多张图片
   * @param {string[]} filePaths
   * @returns {Promise<Array<{ filePath: string, star: number, score: number }>>}
   */
  async batchAnalyze(filePaths) {
    if (!filePaths || filePaths.length === 0) {
      return []
    }

    // 顺序执行避免并发过高导致小程序性能问题
    const results = []
    for (const filePath of filePaths) {
      try {
        const result = await this.getStarRating(filePath)
        results.push({
          filePath,
          star: result.star || 0,
          score: result.score || 0,
          error: result.error || null,
        })
      } catch (err) {
        results.push({
          filePath,
          star: 0,
          score: 0,
          error: { message: err.message },
        })
      }
    }
    return results
  }

  /**
   * 将 AI 美学评分（1-100）映射为星级（1-5）
   * @param {number} score - 美学评分
   * @returns {number} 1-5 星
   */
  toStarRating(score) {
    if (score >= 90) return 5
    if (score >= 75) return 4
    if (score >= 55) return 3
    if (score >= 35) return 2
    return 1
  }

  /**
   * 获取评分文字描述
   * @param {number} star - 星级
   * @returns {string}
   */
  getStarLabel(star) {
    const labels = {
      5: '精选 — 构图、曝光、内容俱佳',
      4: '优秀 — 整体表现出色',
      3: '良好 — 中规中矩',
      2: '一般 — 有改进空间',
      1: '较差 — 构图或曝光有待提升',
    }
    return labels[star] || '未评分'
  }

  /**
   * 获取评级建议
   * @param {AnalysisResult} analysisResult
   * @returns {string[]}
   */
  getSuggestions(analysisResult) {
    const tips = []
    const { composition, quality } = analysisResult

    if (composition.ruleOfThirds < 0.4) {
      tips.push('尝试使用三分法则构图')
    }
    if (quality.sharpness < 0.5) {
      tips.push('图片不够清晰，建议使用更高分辨率')
    }
    if (quality.exposure < 0.3) {
      tips.push('曝光不足，建议增加亮度')
    } else if (quality.exposure > 0.85) {
      tips.push('过曝严重，建议降低曝光')
    }
    if (quality.noise > 0.5) {
      tips.push('噪点较多，建议在光线充足的环境拍摄')
    }

    return tips.length > 0 ? tips : ['构图和曝光良好，继续保持！']
  }
}

module.exports = AIScoringService
