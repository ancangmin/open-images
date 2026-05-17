/**
 * 增强星级评分组件
 *
 * 特性：
 * - 1-5 星评分，支持 0.5 步进（半星）
 * - AI 建议评分对比显示
 * - 点击缩放动画
 * - 每星不同颜色
 * - 评分文字说明
 */

Component({
  properties: {
    /** 当前评分值（0-5，支持 0.5 步进） */
    value: { type: Number, value: 0, observer: '_updateStars' },
    /** 最大星级 */
    max: { type: Number, value: 5 },
    /** 每星尺寸 (rpx) */
    size: { type: Number, value: 48 },
    /** 是否禁用 */
    disabled: { type: Boolean, value: false },
    /** AI 建议评分（0-5，支持小数） */
    aiScore: { type: Number, value: 0, observer: '_updateStars' },
    /** 是否显示 AI 评分对比 */
    showAI: { type: Boolean, value: false },
    /** 是否显示文字说明 */
    showText: { type: Boolean, value: false },
    /** 颜色模式: 'gradient'(从低到高渐变) 或 'single'(统一色) */
    colorMode: { type: String, value: 'gradient' },
  },

  data: {
    starList: [],
    aiStarList: [],
    tapAnimIndex: -1,
    /** 根据星级显示的配色方案 */
    starColors: {
      5: { fill: '#ff9500', glow: 'rgba(255,149,0,0.3)', label: '完美' },
      4: { fill: '#ff9d0a', glow: 'rgba(255,157,10,0.3)', label: '优秀' },
      3: { fill: '#ffb340', glow: 'rgba(255,179,64,0.3)', label: '良好' },
      2: { fill: '#ffcc80', glow: 'rgba(255,204,128,0.3)', label: '一般' },
      1: { fill: '#ffe0b2', glow: 'rgba(255,224,178,0.3)', label: '待提升' },
      0: { fill: '#e0e0e0', glow: 'transparent', label: '未评分' },
    },
  },

  lifetimes: {
    attached() {
      this._updateStars()
    },
  },

  methods: {
    _updateStars() {
      const { value, max, aiScore, showAI } = this.data
      const starList = []
      const aiStarList = []

      for (let i = 1; i <= max; i++) {
        // 用户评分
        const diff = value - (i - 1)
        let fillState = 0 // 0=空, 1=半星, 2=满星
        if (diff >= 1) fillState = 2
        else if (diff >= 0.5) fillState = 1

        starList.push({
          value: i,
          fillState,
          filled: fillState > 0,
          half: fillState === 1,
        })

        // AI 评分
        if (showAI) {
          const aiDiff = aiScore - (i - 1)
          let aiFillState = 0
          if (aiDiff >= 1) aiFillState = 2
          else if (aiDiff >= 0.5) aiFillState = 1
          aiStarList.push({
            value: i,
            fillState: aiFillState,
            filled: aiFillState > 0,
            half: aiFillState === 1,
          })
        }
      }

      this.setData({ starList, aiStarList })
    },

    /** 获取当前评分对应的颜色 */
    _getCurrentColor() {
      const { value, starColors } = this.data
      const star = Math.ceil(value) || 0
      return starColors[star] || starColors[0]
    },

    /** 点击评分 */
    onTap(e) {
      if (this.data.disabled) return
      const rawValue = Number(e.currentTarget.dataset.value)
      // 点击同一星时: 如果已是满星则归零，否则切换半星/满星
      const currentValue = this.data.value
      let newValue

      if (Math.ceil(currentValue) === rawValue) {
        // 点击同一颗星
        if (currentValue === rawValue) {
          // 满星 → 半星
          newValue = rawValue - 0.5
        } else if (currentValue === rawValue - 0.5) {
          // 半星 → 满星
          newValue = rawValue
        } else {
          newValue = rawValue
        }
      } else {
        newValue = rawValue
      }

      // 点击动画
      this.setData({ tapAnimIndex: rawValue })
      setTimeout(() => {
        this.setData({ tapAnimIndex: -1 })
      }, 200)

      if (newValue === currentValue) {
        // 再次点击相同值 → 归零
        newValue = 0
      }

      this.triggerEvent('change', { value: newValue })
    },

    /** 应用 AI 评分 */
    onApplyAI() {
      if (this.data.disabled) return
      this.triggerEvent('applyai', { value: this.data.aiScore })
    },
  },
})
