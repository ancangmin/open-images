/**
 * AI 模块统一入口
 * 
 * 作为 AI 能力的门面，提供：
 * 1. Provider 注册与切换
 * 2. 四大 AI 服务实例（rating / beauty / matting / enhance）
 * 3. 便捷的全局访问接口
 * 
 * 使用示例：
 * ```javascript
 * // app.js 中初始化
 * const AIService = require('./core/ai/index')
 * AIService.use(new AIService.providers.MockProvider())
 * App({ globalData: { ai: AIService } })
 * 
 * // 页面中使用
 * const ai = getApp().globalData.ai
 * 
 * // AI 评分
 * const rating = await ai.rating.getStarRating(filePath)
 * 
 * // AI 美颜
 * const beauty = await ai.beauty.quickBeauty(filePath)
 * 
 * // AI 抠图
 * const matting = await ai.matting.removeBackground(filePath)
 * 
 * // AI 增强
 * const enhance = await ai.enhance.superResolution(filePath, 2)
 * ```
 */

const AIProvider = require('./provider')
const MockProvider = require('./providers/mock')
const AIScoringService = require('./services/rating')
const AIBeautyService = require('./services/beauty')
const AIMattingService = require('./services/matting')
const AIEnhanceService = require('./services/enhance')

class AIServiceManager {
  constructor() {
    this._provider = null

    // 四个服务实例（由当前 provider 驱动）
    this.rating = null
    this.beauty = null
    this.matting = null
    this.enhance = null
  }

  /**
   * 注册/切换 AI Provider
   * @param {AIProvider} providerInstance - AI Provider 实例
   * @returns {Promise<boolean>}
   */
  async use(providerInstance) {
    if (!(providerInstance instanceof AIProvider)) {
      throw new Error('Provider 必须继承 AIProvider 基类')
    }

    // 初始化
    await providerInstance.initialize()
    this._provider = providerInstance

    // 重建服务实例
    this.rating = new AIScoringService(providerInstance)
    this.beauty = new AIBeautyService(providerInstance)
    this.matting = new AIMattingService(providerInstance)
    this.enhance = new AIEnhanceService(providerInstance)

    console.log(`[AI] Provider 已切换为: ${providerInstance.name}`)
    return true
  }

  /**
   * 获取当前 Provider
   * @returns {AIProvider|null}
   */
  getProvider() {
    return this._provider
  }

  /**
   * 健康检查
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    if (!this._provider) {
      console.warn('[AI] 未注册任何 Provider')
      return false
    }
    return this._provider.healthCheck()
  }

  /**
   * 获取当前状态
   * @returns {{ initialized: boolean, provider: string }}
   */
  getStatus() {
    return {
      initialized: this._provider !== null,
      provider: this._provider ? this._provider.name : null,
    }
  }
}

// =================== Provider 类引用 ===================
AIServiceManager.providers = {
  AIProvider,
  MockProvider,
  // 后续可加:
  // TencentProvider,
  // BaiduProvider,
}

// 导出单例
module.exports = new AIServiceManager()
