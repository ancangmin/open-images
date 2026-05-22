// ============================================
// 智绘 — 面部重塑引擎
// 基于关键点的网格变形 (Thin-Plate-Spline 简化)
// 瘦脸/大眼/窄鼻/嘴型/下巴/额头
// ============================================

import type { FaceLandmark } from '../utils/faceDetection';
import { detectFaceWithLandmarks } from '../utils/faceDetection';

export interface ReshapeParams {
  /** 瘦脸 0-100 */
  slimFace: number;
  /** 大眼 0-100 */
  bigEyes: number;
  /** 窄鼻 0-100 */
  narrowNose: number;
  /** 嘴型 -50 ~ +50 (负=缩小, 正=放大) */
  mouthAdjust: number;
  /** 下巴 -50 ~ +50 (负=短缩, 正=拉长) */
  chinAdjust: number;
  /** 额头 -50 ~ +50 (负=降低, 正=提高) */
  foreheadAdjust: number;
}

const DEFAULT_REShape: ReshapeParams = {
  slimFace: 0, bigEyes: 0, narrowNose: 0,
  mouthAdjust: 0, chinAdjust: 0, foreheadAdjust: 0,
};

/**
 * 应用面部重塑到 ImageData
 * 基于关键点驱动的局部网格变形
 */
export function applyFaceReshape(
  imageData: ImageData,
  params: ReshapeParams,
  landmarks: FaceLandmark[] | null,
): ImageData {
  const p = { ...DEFAULT_REShape, ...params };

  if (p.slimFace === 0 && p.bigEyes === 0 && p.narrowNose === 0 &&
      p.mouthAdjust === 0 && p.chinAdjust === 0 && p.foreheadAdjust === 0) {
    return imageData;
  }

  const { data, width, height } = imageData;
  const src = new Uint8ClampedArray(data);

  // 创建变形映射 (前向映射 → 反向映射)
  const mapX = new Float32Array(width * height);
  const mapY = new Float32Array(width * height);

  // 初始化: 每个像素映射到自身
  for (let i = 0; i < width * height; i++) {
    mapX[i] = i % width;
    mapY[i] = Math.floor(i / width);
  }

  // 基于关键点构建变形场
  if (landmarks && landmarks.length > 0) {
    // 瘦脸: 向内挤压面部轮廓
    if (p.slimFace > 0) {
      applySlimFace(mapX, mapY, width, height, p.slimFace / 100, landmarks);
    }
    // 大眼: 扩张眼部区域
    if (p.bigEyes > 0) {
      applyBigEyes(mapX, mapY, width, height, p.bigEyes / 100, landmarks);
    }
    // 窄鼻: 向内收鼻翼
    if (p.narrowNose > 0) {
      applyNarrowNose(mapX, mapY, width, height, p.narrowNose / 100, landmarks);
    }
    // 嘴型调整
    if (p.mouthAdjust !== 0) {
      applyMouthAdjust(mapX, mapY, width, height, p.mouthAdjust / 100, landmarks);
    }
    // 下巴调整
    if (p.chinAdjust !== 0) {
      applyChinAdjust(mapX, mapY, width, height, p.chinAdjust / 100, landmarks);
    }
    // 额头调整
    if (p.foreheadAdjust !== 0) {
      applyForeheadAdjust(mapX, mapY, width, height, p.foreheadAdjust / 100, landmarks);
    }
  }

  // 应用变形映射 (反向映射 + 双线性插值)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const sx = mapX[idx];
      const sy = mapY[idx];

      if (sx === x && sy === y) continue; // 无变形

      // 双线性插值
      const fx = Math.floor(sx), fy = Math.floor(sy);
      const rx = sx - fx, ry = sy - fy;

      if (fx < 0 || fx + 1 >= width || fy < 0 || fy + 1 >= height) continue;

      const i00 = (fy * width + fx) * 4;
      const i10 = (fy * width + (fx + 1)) * 4;
      const i01 = ((fy + 1) * width + fx) * 4;
      const i11 = ((fy + 1) * width + (fx + 1)) * 4;
      const tgt = (y * width + x) * 4;

      for (let c = 0; c < 3; c++) {
        const v = src[i00 + c] * (1 - rx) * (1 - ry) +
                 src[i10 + c] * rx * (1 - ry) +
                 src[i01 + c] * (1 - rx) * ry +
                 src[i11 + c] * rx * ry;
        data[tgt + c] = clamp(Math.round(v), 0, 255);
      }
    }
  }

  return imageData;
}

// ── 各变形实现 ──

function applySlimFace(
  mapX: Float32Array, _mapY: Float32Array,
  w: number, h: number, strength: number,
  landmarks: FaceLandmark[],
) {
  // 面部中心
  const cx = landmarks.reduce((s, l) => s + l.x, 0) / landmarks.length * w;
  const cy = landmarks.reduce((s, l) => s + l.y, 0) / landmarks.length * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const faceRadius = w * 0.25;

      if (dist < faceRadius) {
        // 向内挤压
        const factor = 1 - strength * 0.3 * (1 - dist / faceRadius);
        const idx = y * w + x;
        mapX[idx] = cx + (mapX[idx] - cx) * factor;
      }
    }
  }
}

function applyBigEyes(
  mapX: Float32Array, mapY: Float32Array,
  w: number, h: number, strength: number,
  landmarks: FaceLandmark[],
) {
  // 眼部区中心 (左眼+右眼平均)
  const eyeIndices = [33, 133, 362, 263]; // 左右眼角
  const eyePts = eyeIndices.map(i => landmarks[i]).filter(Boolean);
  if (eyePts.length < 2) return;

  // 处理两组眼睛中心
  for (const baseIdx of [33, 362]) {
    const pt = landmarks[baseIdx];
    if (!pt) continue;
    const cx = pt.x * w, cy = pt.y * h;
    const radius = w * 0.04;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
        if (dist < radius) {
          const factor = 1 + strength * 0.5 * (1 - dist / radius);
          const idx = y * w + x;
          mapX[idx] = cx + (mapX[idx] - cx) / factor;
          mapY[idx] = cy + (mapY[idx] - cy) / factor;
        }
      }
    }
  }
}

function applyNarrowNose(
  mapX: Float32Array, _mapY: Float32Array,
  w: number, h: number, strength: number,
  landmarks: FaceLandmark[],
) {
  const noseTip = landmarks[1];
  if (!noseTip) return;
  const cx = noseTip.x * w;
  const cy = noseTip.y * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const distX = Math.abs(x - cx);
      const distY = Math.abs(y - cy);
      const noseRX = w * 0.04;
      const noseRY = h * 0.06;

      if (distX < noseRX && distY < noseRY) {
        const factor = 1 - strength * 0.4 * (1 - distX / noseRX);
        const idx = y * w + x;
        mapX[idx] = cx + (mapX[idx] - cx) * factor;
      }
    }
  }
}

function applyMouthAdjust(
  mapX: Float32Array, mapY: Float32Array,
  w: number, h: number, strength: number,
  landmarks: FaceLandmark[],
) {
  const lipPts = [61, 291]; // 上下唇中心
  let sumX = 0, sumY = 0, count = 0;
  for (const idx of lipPts) {
    const p = landmarks[idx];
    if (p) { sumX += p.x * w; sumY += p.y * h; count++; }
  }
  if (count === 0) return;
  const cx = sumX / count, cy = sumY / count;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const r = w * 0.05;
      if (dist < r) {
        const factor = 1 + strength * 0.3 * (1 - dist / r);
        const idx = y * w + x;
        mapX[idx] = cx + (mapX[idx] - cx) / factor;
        mapY[idx] = cy + (mapY[idx] - cy) / factor;
      }
    }
  }
}

function applyChinAdjust(
  _mapX: Float32Array, mapY: Float32Array,
  w: number, h: number, strength: number,
  landmarks: FaceLandmark[],
) {
  const chin = landmarks[152];
  if (!chin) return;
  const cx = chin.x * w, cy = chin.y * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const r = w * 0.06;
      if (dist < r) {
        const factor = 1 + strength * 0.4 * (1 - dist / r);
        const idx = y * w + x;
        mapY[idx] = cy + (mapY[idx] - cy) / factor;
      }
    }
  }
}

function applyForeheadAdjust(
  _mapX: Float32Array, mapY: Float32Array,
  w: number, h: number, strength: number,
  landmarks: FaceLandmark[],
) {
  const forehead = landmarks[10];
  if (!forehead) return;
  const cx = forehead.x * w, cy = forehead.y * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const r = w * 0.05;
      if (dist < r) {
        const factor = 1 + strength * 0.3 * (1 - dist / r);
        const idx = y * w + x;
        mapY[idx] = cy + (mapY[idx] - cy) / factor;
      }
    }
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * 便捷函数: 检测人脸 + 应用重塑
 */
export async function detectAndReshape(
  imageData: ImageData,
  params: ReshapeParams,
): Promise<ImageData | null> {
  const result = await detectFaceWithLandmarks(imageData);
  if (!result) return null;
  return applyFaceReshape(imageData, params, result.landmarks);
}
