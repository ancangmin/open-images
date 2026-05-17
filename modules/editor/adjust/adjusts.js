/**
 * 调色参数体系
 * 定义 8 个可调参数及 UI 元数据。
 */

const ADJUST_PARAMS = [
  { id: 'brightness',   label: '亮度',     min: -100, max: 100, default: 0, kernelName: 'brightness',   icon: '☀' },
  { id: 'contrast',     label: '对比度',   min: -100, max: 100, default: 0, kernelName: 'contrast',     icon: '◐' },
  { id: 'saturation',   label: '饱和度',   min: -100, max: 100, default: 0, kernelName: 'saturation',   icon: '🎨' },
  { id: 'temperature',  label: '色温',     min: -100, max: 100, default: 0, kernelName: 'temperature',  icon: '🌡' },
  { id: 'highlights',   label: '高光',     min: -100, max: 100, default: 0, kernelName: 'highlights',   icon: '☀' },
  { id: 'shadows',      label: '阴影',     min: -100, max: 100, default: 0, kernelName: 'shadows',      icon: '☁' },
  { id: 'sharpen',      label: '锐化',     min: 0,     max: 100, default: 0, kernelName: 'sharpen',      icon: '⬜' },
  { id: 'vignette',     label: '暗角',     min: 0,     max: 100, default: 0, kernelName: 'vignette',     icon: '◧' },
]

function getParamDefs() {
  return ADJUST_PARAMS
}

function getParamDef(id) {
  return ADJUST_PARAMS.find(p => p.id === id) || null
}

function toKernelCalls(adjustParams) {
  const calls = []
  for (const param of ADJUST_PARAMS) {
    const value = adjustParams[param.id]
    if (value !== undefined && value !== param.default) {
      calls.push({ kernelName: param.kernelName, value })
    }
  }
  return calls
}

module.exports = { ADJUST_PARAMS, getParamDefs, getParamDef, toKernelCalls }
