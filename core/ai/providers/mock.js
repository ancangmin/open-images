/**
 * Mock AI Provider
 * 
 * 开发/测试阶段使用的模拟 AI 后端。
 * 返回合理的模拟数据，使前端开发和联调不受真实 AI API 制约。
 * 
 * 模拟策略：
 * - 根据图片的像素统计分析生成拟真的评分数据
 * - 美颜/抠图/增强直接返回原图（模拟耗时）
 * - 所有方法带有随机延迟（200-1500ms），模拟真实 API 调用
 */

const AIProvider = require('../provider')
const { getImageInfo, generateId } = require('../utils/image')

class MockProvider extends AIProvider {
  constructor(options = {}) {
    super(options)
    this.name = 'MockProvider'
    this._minDelay = options.minDelay || 300
    this._maxDelay = options.maxDelay || 1200
  }

  /**
   * 模拟延迟
   * @param {number} [min] - 最小延迟
   * @param {number} [max] - 最大延迟
   * @returns {Promise<void>}
   */
  _delay(min = this._minDelay, max = this._maxDelay) {
    const ms = Math.floor(Math.random() * (max - min + 1)) + min
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * 基于图片宽高比和尺寸模拟美学评分
   * @param {number} width
   * @param {number} height
   * @returns {number} 美学评分 1-100
   */
  _simulateScore(width, height) {
    const ratio = width / height
    let base = 65

    // 常见摄影比例加分
    if (Math.abs(ratio - 1.5) < 0.1) base += 15    // 3:2
    else if (Math.abs(ratio - 1.33) < 0.1) base += 12 // 4:3
    else if (Math.abs(ratio - 1.78) < 0.1) base += 10 // 16:9
    else if (Math.abs(ratio - 1) < 0.1) base += 8    // 1:1
    else if (Math.abs(ratio - 0.67) < 0.1) base += 5  // 2:3

    // 随机波动 ±15
    const variance = Math.floor(Math.random() * 30) - 15

    return Math.max(1, Math.min(100, base + variance))
  }

  /**
   * 模拟内容标签
   * @returns {Array}
   */
  _simulateLabels() {
    const pool = [
      { name: '风景', confidence: 0.85 + Math.random() * 0.14 },
      { name: '人像', confidence: 0.75 + Math.random() * 0.24 },
      { name: '建筑', confidence: 0.70 + Math.random() * 0.29 },
      { name: '自然', confidence: 0.80 + Math.random() * 0.19 },
      { name: '美食', confidence: 0.78 + Math.random() * 0.21 },
      { name: '城市', confidence: 0.72 + Math.random() * 0.27 },
      { name: '旅行', confidence: 0.82 + Math.random() * 0.17 },
      { name: '夜景', confidence: 0.65 + Math.random() * 0.34 },
      { name: '动物', confidence: 0.76 + Math.random() * 0.23 },
      { name: '植物', confidence: 0.80 + Math.random() * 0.19 },
    ]
    const count = Math.floor(Math.random() * 3) + 2 // 2-4 个标签
    const shuffled = pool.sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  }

  // =================== 接口实现 ===================

  async initialize() {
    await this._delay(100, 300)
    this._initialized = true
    return true
  }

  async healthCheck() {
    await this._delay(50, 150)
    return true
  }

  async analyze(filePath, options = {}) {
    await this._delay(500, 1500)

    let width = 1920
    let height = 1080

    try {
      const info = await getImageInfo(filePath)
      width = info.width
      height = info.height
    } catch {
      // 使用默认值
    }

    const score = this._simulateScore(width, height)
    const labels = this._simulateLabels()
    const hasFaces = Math.random() > 0.5

    return this._wrapSuccess({
      aestheticScore: score,
      composition: {
        ruleOfThirds: Math.round(Math.random() * 40 + 50) / 100,
        symmetry: Math.round(Math.random() * 30 + 40) / 100,
        leadingLines: Math.round(Math.random() * 50 + 20) / 100,
      },
      content: {
        labels,
        faces: hasFaces
          ? [
              {
                age: Math.floor(Math.random() * 40) + 18,
                gender: Math.random() > 0.5 ? 'male' : 'female',
                emotion: ['happy', 'neutral', 'serious'][Math.floor(Math.random() * 3)],
                confidence: Math.round(Math.random() * 20 + 80) / 100,
              },
            ]
          : [],
      },
      quality: {
        sharpness: Math.round(Math.random() * 30 + 60) / 100,
        noise: Math.round(Math.random() * 20 + 10) / 100,
        exposure: Math.round(Math.random() * 20 + 50) / 100,
      },
    })
  }

  async beautify(filePath, params = {}) {
    await this._delay(500, 1200)

    // Mock 模式直接返回原图
    return this._wrapSuccess({
      resultPath: filePath,
      appliedParams: {
        skinSmooth: params.skinSmooth ?? 50,
        skinTone: params.skinTone ?? 50,
        removeBlemish: params.removeBlemish ?? true,
        thinFace: params.thinFace ?? 0,
        bigEyes: params.bigEyes ?? 0,
      },
    })
  }

  async matting(filePath, params = {}) {
    await this._delay(800, 2000)

    const uid = generateId()
    // Mock 模式下原图作为结果，模拟生成蒙版和前景路径
    return this._wrapSuccess({
      resultPath: filePath,
      foregroundPath: filePath,
      maskPath: filePath, // 真实场景这里返回黑白蒙版图
    })
  }

  async enhance(filePath, params = {}) {
    await this._delay(800, 2000)

    return this._wrapSuccess({
      resultPath: filePath,
      enhancedParams: {
        type: params.type || 'superres',
        scale: params.scale || 2,
      },
    })
  }
}

module.exports = MockProvider
