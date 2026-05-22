// ============================================
// 智绘 — 美颜算法引擎
// 磨皮(高频/低频分离) / 美白 / 亮眼 / 美牙
// CPU Canvas 2D 实现，后续可升级为 WebGL Shader
// ============================================

import { isSkinPixel, FACE_REGIONS, type FaceLandmark, type FaceBox } from '../utils/faceDetection';

export interface BeautyParams {
  /** 磨皮强度 0-100 */
  skinSmooth: number;
  /** 美白强度 0-100 */
  whiten: number;
  /** 亮眼强度 0-100 */
  brightEye: number;
  /** 美牙强度 0-100 */
  whitenTeeth: number;
  /** 祛痘强度 0-100 (通过中值滤波) */
  blemishRemoval: number;
}

const DEFAULT_PARAMS: BeautyParams = {
  skinSmooth: 0,
  whiten: 0,
  brightEye: 0,
  whitenTeeth: 0,
  blemishRemoval: 0,
};

/**
 * 应用美颜效果到 ImageData
 * 所有处理基于人脸检测结果，仅在面部区域操作
 */
export function applyBeautyToImageData(
  imageData: ImageData,
  params: BeautyParams,
  faceBox: FaceBox | null,
  landmarks: FaceLandmark[] | null,
): ImageData {
  const { data, width, height } = imageData;
  const p = { ...DEFAULT_PARAMS, ...params };

  if (p.skinSmooth === 0 && p.whiten === 0 && p.brightEye === 0 &&
      p.whitenTeeth === 0 && p.blemishRemoval === 0) {
    return imageData; // 无处理
  }

  // 创建副本用于卷积操作
  const src = new Uint8ClampedArray(data);

  // 磨皮: 双边滤波近似 (高频/低频分离)
  if (p.skinSmooth > 0) {
    applySkinSmoothing(data, src, width, height, p.skinSmooth / 100, faceBox);
  }

  // 美白: 肤色区域提亮 + 饱和度降低
  if (p.whiten > 0) {
    applySkinWhitening(data, width, height, p.whiten / 100, faceBox);
  }

  // 亮眼: 眼部区域对比度增强
  if (p.brightEye > 0 && landmarks) {
    applyEyeBrightening(data, width, height, p.brightEye / 100, landmarks);
  }

  // 美牙: 牙齿区域(唇间)亮度增强 + 去黄
  if (p.whitenTeeth > 0 && landmarks) {
    applyTeethWhitening(data, width, height, p.whitenTeeth / 100, landmarks);
  }

  // 祛痘祛斑: 中值滤波
  if (p.blemishRemoval > 0) {
    applyBlemishRemoval(data, src, width, height, p.blemishRemoval / 100, faceBox);
  }

  return imageData;
}

/**
 * 磨皮算法: 简化双边滤波
 * 保留边缘的高频纹理过滤，仅处理肤色区域
 */
function applySkinSmoothing(
  dst: Uint8ClampedArray,
  src: Uint8ClampedArray,
  w: number, h: number,
  strength: number,
  faceBox: FaceBox | null,
) {
  if (strength <= 0) return;
  const radius = Math.floor(strength * 8 + 1); // 1-9px
  const sigmaSpatial = radius * 1.5;
  const sigmaColor = 40 * (1 - strength * 0.7);

  // 预计算空间高斯核
  const spatialKernel: number[] = [];
  const kernelSize = radius * 2 + 1;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      spatialKernel.push(Math.exp(-(dx * dx + dy * dy) / (2 * sigmaSpatial * sigmaSpatial)));
    }
  }

  // 有效处理区域
  const fx0 = faceBox ? Math.max(0, Math.floor((faceBox.x - faceBox.width * 0.7) * w)) : 0;
  const fy0 = faceBox ? Math.max(0, Math.floor((faceBox.y - faceBox.height * 0.8) * h)) : 0;
  const fx1 = faceBox ? Math.min(w, Math.ceil((faceBox.x + faceBox.width * 0.7) * w)) : w;
  const fy1 = faceBox ? Math.min(h, Math.ceil((faceBox.y + faceBox.height * 0.8) * h)) : h;

  for (let y = fy0; y < fy1; y++) {
    for (let x = fx0; x < fx1; x++) {
      const idx = (y * w + x) * 4;
      const r0 = src[idx], g0 = src[idx + 1], b0 = src[idx + 2];

      // 仅处理肤色
      if (!isSkinPixel(r0, g0, b0)) continue;

      let sumR = 0, sumG = 0, sumB = 0, sumW = 0;

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;

          const nIdx = (ny * w + nx) * 4;
          const nr = src[nIdx], ng = src[nIdx + 1], nb = src[nIdx + 2];

          const spatialW = spatialKernel[(dy + radius) * kernelSize + (dx + radius)];
          const colorDist = Math.sqrt(
            (nr - r0) ** 2 + (ng - g0) ** 2 + (nb - b0) ** 2
          );
          const colorW = Math.exp(-colorDist * colorDist / (2 * sigmaColor * sigmaColor));
          const weight = spatialW * colorW;

          sumR += nr * weight;
          sumG += ng * weight;
          sumB += nb * weight;
          sumW += weight;
        }
      }

      if (sumW > 0) {
        // 混合系数
        const alpha = strength * 0.8;
        dst[idx]     = r0 * (1 - alpha) + (sumR / sumW) * alpha;
        dst[idx + 1] = g0 * (1 - alpha) + (sumG / sumW) * alpha;
        dst[idx + 2] = b0 * (1 - alpha) + (sumB / sumW) * alpha;
      }
    }
  }
}

/**
 * 肤色美白: 提亮R/G通道 + 适度降低饱和度
 */
function applySkinWhitening(
  data: Uint8ClampedArray,
  w: number, h: number,
  strength: number,
  faceBox: FaceBox | null,
) {
  if (strength <= 0) return;

  const x0 = faceBox ? Math.max(0, Math.floor((faceBox.x - faceBox.width * 0.6) * w)) : 0;
  const y0 = faceBox ? Math.max(0, Math.floor((faceBox.y - faceBox.height * 0.7) * h)) : 0;
  const x1 = faceBox ? Math.min(w, Math.ceil((faceBox.x + faceBox.width * 0.6) * w)) : w;
  const y1 = faceBox ? Math.min(h, Math.ceil((faceBox.y + faceBox.height * 0.7) * h)) : h;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];

      if (!isSkinPixel(r, g, b)) continue;

      // RGB 美白: 提亮 + 向255靠近
      const brightBoost = strength * 40;
      data[idx]     = Math.min(255, r + brightBoost);
      data[idx + 1] = Math.min(255, g + brightBoost * 0.9);
      data[idx + 2] = Math.min(255, b + brightBoost * 0.5);

      // 轻微降低饱和度使皮肤更透亮
      const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const desat = strength * 0.3;
      data[idx]     = data[idx]     * (1 - desat) + gray * desat;
      data[idx + 1] = data[idx + 1] * (1 - desat) + gray * desat;
      data[idx + 2] = data[idx + 2] * (1 - desat) + gray * desat;
    }
  }
}

/**
 * 亮眼: 眼部区域对比度+亮度增强
 */
function applyEyeBrightening(
  data: Uint8ClampedArray,
  w: number, h: number,
  strength: number,
  landmarks: FaceLandmark[],
) {
  if (strength <= 0) return;

  const eyeIndices = [...FACE_REGIONS.leftEye, ...FACE_REGIONS.rightEye];
  const eyePoints = eyeIndices
    .map(i => landmarks.find(l => l.index === i))
    .filter((l): l is FaceLandmark => !!l);

  if (eyePoints.length === 0) return;

  // 计算眼部包围盒
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of eyePoints) {
    const px = p.x * w, py = p.y * h;
    if (px < minX) minX = px; if (px > maxX) maxX = px;
    if (py < minY) minY = py; if (py > maxY) maxY = py;
  }

  const ex0 = Math.max(0, Math.floor(minX) - 4);
  const ey0 = Math.max(0, Math.floor(minY) - 4);
  const ex1 = Math.min(w, Math.ceil(maxX) + 4);
  const ey1 = Math.min(h, Math.ceil(maxY) + 4);

  for (let y = ey0; y < ey1; y++) {
    for (let x = ex0; x < ex1; x++) {
      const idx = (y * w + x) * 4;

      // 亮度增强
      data[idx]     = Math.min(255, data[idx]     + strength * 30);
      data[idx + 1] = Math.min(255, data[idx + 1] + strength * 30);
      data[idx + 2] = Math.min(255, data[idx + 2] + strength * 25);

      // 对比度微调 (S曲线)
      const mid = 128;
      for (let c = 0; c < 3; c++) {
        const v = data[idx + c];
        data[idx + c] = Math.min(255, Math.max(0, mid + (v - mid) * (1 + strength * 0.5)));
      }
    }
  }
}

/**
 * 美牙: 唇间区域的牙齿美白
 */
function applyTeethWhitening(
  data: Uint8ClampedArray,
  w: number, h: number,
  strength: number,
  landmarks: FaceLandmark[],
) {
  if (strength <= 0) return;

  // 唇部中心向下区域估算为牙齿区
  const lipIndices = FACE_REGIONS.lips;
  const lipPoints = lipIndices
    .map(i => landmarks.find(l => l.index === i))
    .filter((l): l is FaceLandmark => !!l);

  if (lipPoints.length === 0) return;

  let sumX = 0, sumY = 0;
  for (const p of lipPoints) { sumX += p.x; sumY += p.y; }
  const cx = (sumX / lipPoints.length) * w;
  const cy = (sumY / lipPoints.length) * h;

  // 口腔区域: 唇部中心上下约6px高的条带
  const tx0 = Math.max(0, Math.floor(cx - 8));
  const ty0 = Math.max(0, Math.floor(cy - 6));
  const tx1 = Math.min(w, Math.ceil(cx + 8));
  const ty1 = Math.min(h, Math.ceil(cy + 6));

  for (let y = ty0; y < ty1; y++) {
    for (let x = tx0; x < tx1; x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];

      // 去黄: 增强蓝色通道
      data[idx]     = Math.min(255, r + strength * 40);
      data[idx + 1] = Math.min(255, g + strength * 35);
      data[idx + 2] = Math.min(255, b + strength * 50);
    }
  }
}

/**
 * 祛痘祛斑: 中值滤波 (仅小斑点)
 */
function applyBlemishRemoval(
  dst: Uint8ClampedArray,
  src: Uint8ClampedArray,
  w: number, h: number,
  strength: number,
  faceBox: FaceBox | null,
) {
  if (strength <= 0) return;

  const radius = Math.floor(strength * 3 + 1); // 1-4px
  const x0 = faceBox ? Math.max(0, Math.floor((faceBox.x - faceBox.width * 0.5) * w)) : 0;
  const y0 = faceBox ? Math.max(0, Math.floor((faceBox.y - faceBox.height * 0.6) * h)) : 0;
  const x1 = faceBox ? Math.min(w, Math.ceil((faceBox.x + faceBox.width * 0.5) * w)) : w;
  const y1 = faceBox ? Math.min(h, Math.ceil((faceBox.y + faceBox.height * 0.6) * h)) : h;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * w + x) * 4;
      if (!isSkinPixel(src[idx], src[idx + 1], src[idx + 2])) continue;

      for (let c = 0; c < 3; c++) {
        const vals: number[] = [];
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            vals.push(src[(ny * w + nx) * 4 + c]);
          }
        }
        vals.sort((a, b) => a - b);
        dst[idx + c] = vals[Math.floor(vals.length / 2)];
      }
      // 混合
      const alpha = strength * 0.6;
      dst[idx]     = src[idx]     * (1 - alpha) + dst[idx]     * alpha;
      dst[idx + 1] = src[idx + 1] * (1 - alpha) + dst[idx + 1] * alpha;
      dst[idx + 2] = src[idx + 2] * (1 - alpha) + dst[idx + 2] * alpha;
    }
  }
}
