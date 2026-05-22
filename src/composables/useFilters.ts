// ============================================
// 智绘 — WebGL 片段着色器滤镜引擎
// 像素级图像处理，支持16+滤镜参数的GPU加速
// ============================================

import type { FilterState } from '../types';

/**
 * 将 FilterState 转换为 CSS Filter 字符串（CPU 回退路径）
 */
export function buildCSSFilter(filters: FilterState): string {
  const b = 100 + (filters.brightness ?? 0);
  const c = 100 + (filters.contrast ?? 0);
  const s = 100 + (filters.saturation ?? 0);
  const sep = filters.sepia ?? 0;
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%) sepia(${sep}%)`;
}

/**
 * 将16项滤镜参数应用到 Canvas 2D ImageData（CPU路径）
 * 用于 WebGL 不可用时的降级方案
 * 注意：完整效果请使用 WebGL 路径；此实现为轻量级近似
 */
export function applyFiltersToImageData(
  imageData: ImageData,
  filters: FilterState
): ImageData {
  const { data, width, height } = imageData;
  const len = data.length;
  const f = normalizeFilters(filters);
  const cx = width / 2, cy = height / 2;
  const maxDist = Math.sqrt(cx * cx + cy * cy);

  for (let i = 0; i < len; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // 曝光 (Exposure): 像素 * 2^exposure
    const ev = Math.pow(2, f.exposure / 100);
    r *= ev; g *= ev; b *= ev;

    // 亮度
    const brightOff = (f.brightness / 100) * 128;
    r += brightOff; g += brightOff; b += brightOff;

    // 对比度
    const contrastFactor = (259 * (f.contrast + 255)) / (255 * (259 - f.contrast));
    r = contrastFactor * (r - 128) + 128;
    g = contrastFactor * (g - 128) + 128;
    b = contrastFactor * (b - 128) + 128;

    // 饱和度
    const sat = 1 + f.saturation / 100;
    const grayVal = 0.299 * r + 0.587 * g + 0.114 * b;
    r = grayVal + sat * (r - grayVal);
    g = grayVal + sat * (g - grayVal);
    b = grayVal + sat * (b - grayVal);

    // 色温模拟 (R/B通道调整)
    const tempOff = f.temperature / 100;
    r += tempOff * 25;
    b -= tempOff * 25;

    // 复古色温 (Sepia)
    if (f.sepia > 0) {
      const sepF = f.sepia / 100;
      const newR = 0.393 * r + 0.769 * g + 0.189 * b;
      const newG = 0.349 * r + 0.686 * g + 0.168 * b;
      const newB = 0.272 * r + 0.534 * g + 0.131 * b;
      r = r + sepF * (newR - r);
      g = g + sepF * (newG - g);
      b = b + sepF * (newB - b);
    }

    // 高光/阴影/白场/黑场
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 160) {
      r += f.highlights / 100 * 30; g += f.highlights / 100 * 30; b += f.highlights / 100 * 30;
    }
    if (lum < 96) {
      r += f.shadows / 100 * 30; g += f.shadows / 100 * 30; b += f.shadows / 100 * 30;
    }
    if (lum > 192) {
      r += f.whites / 100 * 20; g += f.whites / 100 * 20; b += f.whites / 100 * 20;
    }
    if (lum < 64) {
      r += f.blacks / 100 * 20; g += f.blacks / 100 * 20; b += f.blacks / 100 * 20;
    }

    // 色调 (Tint)
    r += (f.tint / 100) * 10;
    g -= (f.tint / 100) * 10;

    // 去雾 (简化: 提升暗部 + 降低整体亮度来增加对比通透感)
    if (f.dehaze !== 0) {
      const dehazeF = f.dehaze / 100;
      const minVal = Math.min(r, g, b);
      const factor = 1 - dehazeF * 0.3 * (1 - minVal / 255);
      r = (r - dehazeF * 20) / Math.max(factor, 0.1);
      g = (g - dehazeF * 20) / Math.max(factor, 0.1);
      b = (b - dehazeF * 20) / Math.max(factor, 0.1);
    }

    // 清晰度 (简化: 扩展中间调对比度)
    if (f.clarity !== 0) {
      const midFactor = 1 + (f.clarity / 100) * 0.3;
      r = 128 + (r - 128) * midFactor;
      g = 128 + (g - 128) * midFactor;
      b = 128 + (b - 128) * midFactor;
    }

    // 锐度 (USM需要卷积核，CPU降级路径此处跳过)
    // 完整的锐化在 WebGL 着色器中实现

    // 暗角 (Vignette): 基于径向距离
    if (f.vignette !== 0) {
      const px = (i / 4) % width;
      const py = Math.floor((i / 4) / width);
      const dx = (px - cx) / cx;
      const dy = (py - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const vignetteF = 1 - Math.max(0, (dist - 0.5) * 2) * Math.abs(f.vignette) / 100;
      const vigFactor = f.vignette > 0 ? vignetteF : 1 + (1 - vignetteF);
      r *= vigFactor; g *= vigFactor; b *= vigFactor;
    }

    // 颗粒 (Grain)
    if (f.grain > 0) {
      const noise = (Math.random() - 0.5) * f.grain * 0.8;
      r += noise; g += noise; b += noise;
    }

    // 钳位
    data[i]     = clamp(r, 0, 255);
    data[i + 1] = clamp(g, 0, 255);
    data[i + 2] = clamp(b, 0, 255);
  }

  return imageData;
}

/** 滤镜参数归一化 */
function normalizeFilters(f: FilterState): FilterState {
  return {
    brightness: f.brightness ?? 0,
    contrast: f.contrast ?? 0,
    saturation: f.saturation ?? 0,
    sepia: f.sepia ?? 0,
    exposure: f.exposure ?? 0,
    temperature: f.temperature ?? 0,
    tint: f.tint ?? 0,
    highlights: f.highlights ?? 0,
    shadows: f.shadows ?? 0,
    whites: f.whites ?? 0,
    blacks: f.blacks ?? 0,
    clarity: f.clarity ?? 0,
    sharpness: f.sharpness ?? 0,
    vignette: f.vignette ?? 0,
    grain: f.grain ?? 0,
    dehaze: f.dehaze ?? 0,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * 检查 WebGL 2 可用性
 */
export function isWebGL2Available(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch { return false; }
}
