/**
 * WatchXM - 照片管理美化小程序
 * 
 * 应用入口：初始化 Store、AI 模块、全局配置
 */
const AIService = require('./core/ai/index')
const Store = require('./core/store/index')

App({
  onLaunch() {
    // 初始化全局 Store
    this.store = Store
    this.store.load()

    // 初始化 AI 模块（Mock Provider，开发阶段）
    this.initAI()

    console.log('[WatchXM] App Launch')
  },

  async initAI() {
    try {
      this.ai = AIService
      await this.ai.use(new AIService.providers.MockProvider())
      console.log('[WatchXM] AI 模块初始化完成')
    } catch (err) {
      console.warn('[WatchXM] AI 模块初始化失败:', err)
      this.ai = null
    }
  },

  globalData: {
    userInfo: null,
  },
})
