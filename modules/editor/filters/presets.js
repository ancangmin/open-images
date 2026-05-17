/**
 * 预设滤镜定义
 * 每个 preset 由多个 kernel 步骤组成，按顺序依次应用。
 */
const kernels = require('./kernels')

const PRESETS = {
  bAndW: {
    name: 'bAndW', label: '黑白', icon: '⬛',
    steps: [
      { kernel: kernels.grayscale, params: {} },
      { kernel: kernels.contrast, params: { value: 15 } },
    ],
  },
  vintage: {
    name: 'vintage', label: '复古', icon: '🟫',
    steps: [
      { kernel: kernels.sepia, params: {} },
      { kernel: kernels.brightness, params: { value: -10 } },
      { kernel: kernels.contrast, params: { value: -10 } },
      { kernel: kernels.vignette, params: { value: 30 } },
    ],
  },
  lomo: {
    name: 'lomo', label: 'LOMO', icon: '🔲',
    steps: [
      { kernel: kernels.contrast, params: { value: 20 } },
      { kernel: kernels.saturation, params: { value: 20 } },
      { kernel: kernels.vignette, params: { value: 50 } },
    ],
  },
  japanese: {
    name: 'japanese', label: '日系', icon: '🌸',
    steps: [
      { kernel: kernels.brightness, params: { value: 15 } },
      { kernel: kernels.contrast, params: { value: -10 } },
      { kernel: kernels.saturation, params: { value: -15 } },
      { kernel: kernels.temperature, params: { value: 5 } },
    ],
  },
  film: {
    name: 'film', label: '胶片', icon: '🎞',
    steps: [
      { kernel: kernels.contrast, params: { value: 25 } },
      { kernel: kernels.saturation, params: { value: -20 } },
      { kernel: kernels.vignette, params: { value: 20 } },
      { kernel: kernels.noise, params: { value: 8 } },
    ],
  },
  cinematic: {
    name: 'cinematic', label: '电影', icon: '🎬',
    steps: [
      { kernel: kernels.contrast, params: { value: 30 } },
      { kernel: kernels.temperature, params: { value: -10 } },
      { kernel: kernels.vignette, params: { value: 40 } },
      { kernel: kernels.saturation, params: { value: -10 } },
    ],
  },
  warmSun: {
    name: 'warmSun', label: '暖阳', icon: '☀',
    steps: [
      { kernel: kernels.temperature, params: { value: 30 } },
      { kernel: kernels.brightness, params: { value: 10 } },
      { kernel: kernels.saturation, params: { value: 10 } },
    ],
  },
  coolTone: {
    name: 'coolTone', label: '冷调', icon: '❄',
    steps: [
      { kernel: kernels.temperature, params: { value: -30 } },
      { kernel: kernels.saturation, params: { value: -10 } },
      { kernel: kernels.brightness, params: { value: 5 } },
    ],
  },
  dreamy: {
    name: 'dreamy', label: '梦幻', icon: '🌈',
    steps: [
      { kernel: kernels.brightness, params: { value: 20 } },
      { kernel: kernels.contrast, params: { value: -20 } },
      { kernel: kernels.saturation, params: { value: 10 } },
      { kernel: kernels.blur, params: { radius: 1 } },
    ],
  },
  food: {
    name: 'food', label: '美食', icon: '🍜',
    steps: [
      { kernel: kernels.saturation, params: { value: 25 } },
      { kernel: kernels.contrast, params: { value: 15 } },
      { kernel: kernels.temperature, params: { value: 15 } },
      { kernel: kernels.sharpen, params: { value: 20 } },
    ],
  },
  portrait: {
    name: 'portrait', label: '人像', icon: '👤',
    steps: [
      { kernel: kernels.brightness, params: { value: 10 } },
      { kernel: kernels.contrast, params: { value: 5 } },
      { kernel: kernels.saturation, params: { value: -5 } },
      { kernel: kernels.sharpen, params: { value: 10 } },
    ],
  },
  sunset: {
    name: 'sunset', label: '黄昏', icon: '🌅',
    steps: [
      { kernel: kernels.temperature, params: { value: 40 } },
      { kernel: kernels.saturation, params: { value: 20 } },
      { kernel: kernels.contrast, params: { value: 15 } },
      { kernel: kernels.vignette, params: { value: 40 } },
    ],
  },
  crossProcess: {
    name: 'crossProcess', label: '反转负冲', icon: '🔄',
    steps: [
      { kernel: kernels.contrast, params: { value: 25 } },
      { kernel: kernels.saturation, params: { value: 15 } },
      { kernel: kernels.temperature, params: { value: 20 } },
      { kernel: kernels.tint, params: { value: 15 } },
    ],
  },
  noir: {
    name: 'noir', label: 'NOIR', icon: '⚫',
    steps: [
      { kernel: kernels.grayscale, params: {} },
      { kernel: kernels.contrast, params: { value: 40 } },
      { kernel: kernels.brightness, params: { value: -10 } },
    ],
  },
  sketch: {
    name: 'sketch', label: '素描', icon: '✏',
    steps: [
      { kernel: kernels.emboss, params: {} },
      { kernel: kernels.grayscale, params: {} },
      { kernel: kernels.invert, params: {} },
    ],
  },
}

function getPresetList() {
  return Object.values(PRESETS).map(p => ({
    name: p.name,
    label: p.label,
    icon: p.icon,
  }))
}

function getPreset(name) {
  return PRESETS[name] || null
}

module.exports = { PRESETS, getPresetList, getPreset }
