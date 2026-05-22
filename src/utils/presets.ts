// ============================================
// 智绘 — 内置滤镜预设库 (50+ 预设，6大类别)
// ============================================

import type { FilterPreset, PresetCategory, FilterState } from '../types';

/** 默认滤镜状态 (全归零) */
const neutral: FilterState = {
  brightness: 0, contrast: 0, saturation: 0, sepia: 0,
  exposure: 0, temperature: 0, tint: 0,
  highlights: 0, shadows: 0, whites: 0, blacks: 0,
  clarity: 0, sharpness: 0, vignette: 0, grain: 0, dehaze: 0,
};

function p(overrides: Partial<FilterState>): FilterState {
  return { ...neutral, ...overrides };
}

export const FILTER_PRESETS: FilterPreset[] = [
  // ── 质感胶片 (20+) ──
  { name: '富士 Classic',     category: '胶片', description: '经典富士胶片色调，暖调微绿',       filters: p({ contrast: 15, temperature: 8, saturation: -5, vignette: 15, grain: 5 }) },
  { name: '柯达 Gold',        category: '胶片', description: '柯达金胶卷暖黄色调',              filters: p({ brightness: 5, contrast: 10, temperature: 15, saturation: 10, grain: 3 }) },
  { name: '宝丽来',           category: '胶片', description: '柔和的宝丽来即时成像风格',            filters: p({ brightness: 10, contrast: -5, saturation: -10, vignette: 20, temperature: 5 }) },
  { name: 'AGFA Vista',       category: '胶片', description: '鲜艳饱和的AGFA风格',              filters: p({ saturation: 20, contrast: 15, sharpness: 10 }) },
  { name: 'Tri-X 400',        category: '胶片', description: '经典黑白高感光度胶卷',              filters: p({ saturation: -100, contrast: 30, grain: 20, brightness: -5 }) },
  { name: 'Portra 400',       category: '胶片', description: '肤色优化的人像专用胶卷',             filters: p({ contrast: -5, saturation: 5, temperature: 10, highlights: -10 }) },
  { name: 'Fuji Superia',     category: '胶片', description: '高饱和日常胶卷',                  filters: p({ saturation: 25, contrast: 20, sharpness: 15 }) },
  { name: 'Cinestill 800T',   category: '胶片', description: '灯光型电影胶卷，暖调霓虹光晕',        filters: p({ temperature: 20, contrast: 25, tint: -5, saturation: -5 }) },
  { name: 'Ilford HP5',       category: '胶片', description: '经典英伦黑白',                  filters: p({ saturation: -100, contrast: 25, grain: 15, brightness: -10 }) },
  { name: 'Fuji 400H',        category: '胶片', description: '柔和肤色的婚礼专用胶卷',            filters: p({ contrast: -8, saturation: 8, highlights: -15, temperature: 5 }) },
  { name: 'Ektachrome',       category: '胶片', description: '高饱和反转片蓝色调',               filters: p({ saturation: 15, contrast: 10, temperature: -5, sharpness: 10 }) },
  { name: 'Lomography',       category: '胶片', description: 'Lomo强烈暗角和色彩偏移',           filters: p({ vignette: 40, contrast: 30, saturation: 25, grain: 10 }) },
  { name: '褪色老照片',         category: '胶片', description: '岁月褪色感',                     filters: p({ brightness: -10, contrast: -15, saturation: -20, sepia: 15, grain: 8 }) },
  { name: '日系清新',           category: '胶片', description: '低饱和高曝日系风格',               filters: p({ brightness: 20, contrast: -10, saturation: -10, temperature: -5, highlights: 15 }) },
  { name: '森系绿调',           category: '胶片', description: '森林绿色偏调',                   filters: p({ temperature: -10, tint: 5, saturation: 5, shadows: 10 }) },
  { name: '暖阳胶片',           category: '胶片', description: '午后阳光柔和暖调',                 filters: p({ temperature: 15, brightness: 10, contrast: -5, highlights: 10, vignette: 5 }) },

  // ── 电影色调 (15+) ──
  { name: '赛博朋克',           category: '电影', description: '蓝紫氛围霓虹都市',               filters: p({ temperature: -25, tint: 20, contrast: 25, saturation: 10, shadows: 20 }) },
  { name: '好莱坞暖调',         category: '电影', description: '好莱坞大片的橙青色调',              filters: p({ temperature: 15, tint: -10, contrast: 20, shadows: 10, highlights: -10 }) },
  { name: 'Noir 黑色',         category: '电影', description: '高对比度黑色电影风格',              filters: p({ contrast: 35, brightness: -15, saturation: -80, grain: 15, vignette: 25 }) },
  { name: 'Teal & Orange',    category: '电影', description: '蓝绿+橙经典电影调色',             filters: p({ temperature: 10, tint: -15, contrast: 20, saturation: 15 }) },
  { name: '暗夜城市',           category: '电影', description: '都市夜景暗调',                   filters: p({ brightness: -15, contrast: 30, temperature: -10, saturation: 5, vignette: 20 }) },
  { name: '极简摄影',           category: '电影', description: '极简主义高亮调',                  filters: p({ brightness: 20, contrast: -5, saturation: -15, highlights: 20 }) },
  { name: '逆光电影感',         category: '电影', description: '逆光感朦胧氛围',                  filters: p({ brightness: 15, contrast: -10, highlights: 25, shadows: -10, dehaze: -5 }) },
  { name: '荒野西部',           category: '电影', description: '美国西部电影风沙暖调',              filters: p({ temperature: 20, saturation: 10, contrast: 15, grain: 5 }) },
  { name: '唯美光晕',           category: '电影', description: '柔焦光晕浪漫效果',                filters: p({ brightness: 10, contrast: -15, saturation: 5, highlights: 20, clarity: -15 }) },
  { name: '蓝调时刻',           category: '电影', description: '日落后蓝调氛围',                  filters: p({ temperature: -20, contrast: 10, brightness: -5, saturation: -5 }) },
  { name: '高调人像',           category: '电影', description: '纯白背景高调处理',                filters: p({ brightness: 25, contrast: -10, highlights: 30, whites: 15, saturation: -5 }) },

  // ── 复古怀旧 (15+) ──
  { name: '70年代',            category: '复古', description: '温暖怀旧的70年代风格',             filters: p({ temperature: 18, contrast: -5, saturation: 10, sepia: 20, grain: 5 }) },
  { name: '80年代',            category: '复古', description: '高饱和霓虹80年代',               filters: p({ saturation: 30, contrast: 20, temperature: 10, grain: 3 }) },
  { name: '磁带录音机',         category: '复古', description: '模拟磁带模糊噪音效果',             filters: p({ saturation: -10, contrast: -10, brightness: -5, grain: 12 }) },
  { name: '旧报纸',             category: '复古', description: '泛黄旧报纸色调',                 filters: p({ sepia: 40, contrast: 20, brightness: -10, saturation: -30, grain: 8 }) },
  { name: '褪色明信片',         category: '复古', description: '旅行明信片褪色感',               filters: p({ brightness: 5, contrast: -15, saturation: -20, sepia: 10, vignette: 15 }) },
  { name: 'VHS 录像带',        category: '复古', description: 'VHS 录像带画质模拟',             filters: p({ saturation: 10, contrast: 25, brightness: -5, grain: 8 }) },
  { name: '暗房印相',           category: '复古', description: '暗房手工印相质感',               filters: p({ contrast: 35, brightness: -10, saturation: -50, vignette: 25, grain: 5 }) },
  { name: '做旧效果',           category: '复古', description: '人工做旧划痕质感',               filters: p({ contrast: 10, saturation: -15, brightness: -5, grain: 10, vignette: 10 }) },
  { name: '胶片颗粒',           category: '复古', description: '极粗颗粒胶片效果',                filters: p({ grain: 25, contrast: 15, saturation: -10 }) },
  { name: '咖啡色调',           category: '复古', description: '温暖咖啡棕色单色',               filters: p({ sepia: 70, saturation: 20, contrast: 15, temperature: 25 }) },

  // ── 清新自然 (15+) ──
  { name: '日系通透',           category: '清新', description: '日系透明感写真',                filters: p({ brightness: 15, contrast: -8, saturation: -5, highlights: 10, temperature: -5 }) },
  { name: '小清新绿',           category: '清新', description: '青草地的日系小清新',              filters: p({ saturation: 5, temperature: -8, tint: 5, brightness: 10, contrast: -5 }) },
  { name: '奶茶色调',           category: '清新', description: '温暖奶茶色氛围',                 filters: p({ temperature: 12, saturation: 8, brightness: 5, contrast: -5, highlights: 10 }) },
  { name: '空气感',             category: '清新', description: '通透空气质感',                  filters: p({ brightness: 12, contrast: -12, dehaze: -10, clarity: -10, saturation: -5 }) },
  { name: '薄荷冰凉',           category: '清新', description: '清凉薄荷冷色调',                 filters: p({ temperature: -15, tint: -5, saturation: 5, contrast: -5, brightness: 5 }) },
  { name: '晴空蓝',             category: '清新', description: '湛蓝晴空增强',                  filters: p({ saturation: 10, temperature: -10, contrast: 5, dehaze: 10, clarity: 5 }) },
  { name: '奶油肤色',           category: '清新', description: '奶油般柔滑肤色效果',              filters: p({ contrast: -10, clarity: -10, saturation: -5, highlights: 5, brightness: 5 }) },
  { name: '阳光气泡',           category: '清新', description: '阳光气泡活力效果',               filters: p({ brightness: 18, contrast: 5, saturation: 10, highlights: 15, temperature: 5 }) },
  { name: '春季花粉',           category: '清新', description: '春季粉嫩色调',                  filters: p({ temperature: 8, tint: 10, saturation: 8, brightness: 10, contrast: -5 }) },

  // ── 黑白经典 (10+) ──
  { name: '高对比黑白',         category: '黑白', description: '戏剧性高对比度黑白',              filters: p({ saturation: -100, contrast: 35, brightness: -5, grain: 3 }) },
  { name: '低调黑白',           category: '黑白', description: '暗调深沉黑白',                  filters: p({ saturation: -100, contrast: 20, brightness: -20, vignette: 20 }) },
  { name: '柔和黑白',           category: '黑白', description: '柔和灰阶过渡',                  filters: p({ saturation: -100, contrast: -10, brightness: 5 }) },
  { name: '银盐黑白',           category: '黑白', description: '银盐相纸质感',                  filters: p({ saturation: -100, contrast: 25, brightness: -5, grain: 8, vignette: 10 }) },
  { name: '暖调黑白',           category: '黑白', description: '微暖色调黑白',                  filters: p({ saturation: -100, temperature: 10, contrast: 15, sepia: 15 }) },
  { name: '冷调黑白',           category: '黑白', description: '微冷色调黑白',                  filters: p({ saturation: -100, temperature: -10, contrast: 20 }) },
  { name: '红外黑白',           category: '黑白', description: '模拟红外胶片效果',               filters: p({ saturation: -100, contrast: 30, brightness: 10, grain: 5 }) },
  { name: '湿版火棉胶',         category: '黑白', description: '19世纪湿版火棉胶工艺',            filters: p({ saturation: -100, contrast: 28, brightness: -10, vignette: 35, grain: 10 }) },

  // ── 人像专用 (10+) ──
  { name: '奶油人像',           category: '人像', description: '奶油般柔化肤色',                filters: p({ contrast: -10, clarity: -15, saturation: -5, highlights: -5, temperature: 5 }) },
  { name: '日系人像',           category: '人像', description: '日系写真人像',                  filters: p({ brightness: 15, contrast: -8, saturation: -5, highlights: 10, clarity: -5 }) },
  { name: '阳光人像',           category: '人像', description: '温暖阳光人像',                  filters: p({ temperature: 12, brightness: 10, contrast: -5, saturation: 5, highlights: 10 }) },
  { name: '时尚人像',           category: '人像', description: '时尚杂志质感',                  filters: p({ contrast: 15, clarity: 10, saturation: 10, sharpness: 15, temperature: -5 }) },
  { name: '婚纱美白',           category: '人像', description: '婚纱级亮白肤色',                filters: p({ brightness: 15, contrast: -10, saturation: -10, highlights: 15, whites: 10 }) },
  { name: '暗调人像',           category: '人像', description: '暗调情绪人像',                  filters: p({ brightness: -10, contrast: 20, shadows: 10, blacks: 5, vignette: 15 }) },
  { name: '夜景人像',           category: '人像', description: '夜景暖调人像',                  filters: p({ temperature: 15, contrast: 20, brightness: 5, saturation: 10, vignette: 5 }) },
  { name: '逆光人像',           category: '人像', description: '逆光氛围感',                    filters: p({ brightness: 12, contrast: -10, highlights: 25, temperature: 10, dehaze: -5 }) },
  { name: '证件照优化',         category: '人像', description: '自然肤色均匀度调整',              filters: p({ contrast: 5, brightness: 5, clarity: 5, saturation: -5, sharpness: 5 }) },
];

/** 按类别获取预设 */
export function getPresetsByCategory(category: PresetCategory): FilterPreset[] {
  return FILTER_PRESETS.filter(p => p.category === category);
}

/** 获取所有类别名 */
export function getAllCategories(): PresetCategory[] {
  return ['胶片', '电影', '复古', '清新', '黑白', '人像'];
}
