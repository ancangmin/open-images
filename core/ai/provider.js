/**
 * AI Provider 抽象基类
 * 
 * 定义所有 AI 后端必须实现的接口契约。
 * 所有方法返回 Promise，统一错误处理格式。
 * 
 * @abstract
 */
class AIProvider {
  constructor(options = {}) {
    if (new.target === AIProvider) {
      throw new Error('AIProvider 是抽象类，不能直接实例化')
    }
    this.name = 'BaseProvider'
    this.options = options
    this._initialized = false
  }

  /**
   * 初始化 Provider（如鉴权、加载配置）
   * @returns {Promise<boolean>}
   */
  async initialize() {
    this._initialized = true
    return true
  }

  /**
   * 健康检查
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    return this._initialized
  }

  // =================== 子类必须实现 ===================

  /**
   * 分析图片 — AI 评分 + 内容识别 + 画质评估
   * @param {string} filePath - 图片本地路径
   * @param {object} [options] - 分析选项
   * @returns {Promise<AnalysisResult>}
   */
  async analyze(filePath, options = {}) {
    throw new Error(`${this.name} 未实现 analyze 方法`)
  }

  /**
   * 美颜处理
   * @param {string} filePath - 图片本地路径
   * @param {BeautifyParams} [params] - 美颜参数
   * @returns {Promise<ImageResult>}
   */
  async beautify(filePath, params = {}) {
    throw new Error(`${this.name} 未实现 beautify 方法`)
  }

  /**
   * 抠图/背景移除
   * @param {string} filePath - 图片本地路径
   * @param {MattingParams} [params] - 抠图参数
   * @returns {Promise<MattingResult>}
   */
  async matting(filePath, params = {}) {
    throw new Error(`${this.name} 未实现 matting 方法`)
  }

  /**
   * 图片增强（超分、降噪、去模糊、修复）
   * @param {string} filePath - 图片本地路径
   * @param {EnhanceParams} [params] - 增强参数
   * @returns {Promise<ImageResult>}
   */
  async enhance(filePath, params = {}) {
    throw new Error(`${this.name} 未实现 enhance 方法`)
  }

  // =================== 工具方法 ===================

  /**
   * 统一错误包装
   * @param {Error} error 
   * @returns {{ success: false, error: { code: string, message: string } }}
   */
  _wrapError(error) {
    return {
      success: false,
      error: {
        code: error.code || 'AI_SERVICE_ERROR',
        message: error.message || 'AI 服务调用失败',
      },
    }
  }

  /**
   * 统一成功包装
   * @param {object} data
   * @returns {{ success: true, data }}
   */
  _wrapSuccess(data) {
    return { success: true, data }
  }
}

// =================== 类型定义 (JSDoc) ===================

/**
 * @typedef {object} AnalysisResult
 * @property {number} aestheticScore - 美学评分 1-100
 * @property {CompositionAnalysis} composition - 构图分析
 * @property {ContentAnalysis} content - 内容识别
 * @property {QualityAssessment} quality - 画质评估
 */

/**
 * @typedef {object} CompositionAnalysis
 * @property {number} ruleOfThirds - 三分法则得分 0-1
 * @property {number} symmetry - 对称性得分 0-1
 * @property {number} leadingLines - 引导线得分 0-1
 */

/**
 * @typedef {object} ContentAnalysis
 * @property {Array<{name: string, confidence: number}>} labels - 内容标签
 * @property {Array<{age: number, gender: string, emotion: string}>} faces - 人脸信息
 */

/**
 * @typedef {object} QualityAssessment
 * @property {number} sharpness - 清晰度 0-1
 * @property {number} noise - 噪点水平 0-1
 * @property {number} exposure - 曝光度 0-1
 */

/**
 * @typedef {object} BeautifyParams
 * @property {number} [skinSmooth=50] - 磨皮 0-100
 * @property {number} [skinTone=50] - 肤色 0-100
 * @property {boolean} [removeBlemish=true] - 祛痘
 * @property {number} [thinFace=0] - 瘦脸 0-100
 * @property {number} [bigEyes=0] - 大眼 0-100
 */

/**
 * @typedef {object} MattingParams
 * @property {'human'|'product'} [type='human'] - 抠图类型
 * @property {boolean} [refine=true] - 精细边缘
 */

/**
 * @typedef {object} EnhanceParams
 * @property {'superres'|'denoise'|'deblur'|'restore'} [type='superres'] - 增强类型
 * @property {number} [scale=2] - 放大倍数
 */

/**
 * @typedef {object} ImageResult
 * @property {string} resultPath - 处理后图片路径
 */

/**
 * @typedef {object} MattingResult
 * @property {string} resultPath - 抠图结果路径 (透明背景)
 * @property {string} foregroundPath - 前景路径
 * @property {string} maskPath - 蒙版路径
 */

module.exports = AIProvider
