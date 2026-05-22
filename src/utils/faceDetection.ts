// ============================================
// 智绘 — 人脸检测与面部关键点定位
// 基于 ONNX BlazeFace + FaceMesh (CPU降级模拟)
// ============================================

/** 人脸边界框 */
export interface FaceBox {
  x: number;        // 中心 x (归一化 0-1)
  y: number;        // 中心 y (归一化 0-1)
  width: number;    // 宽度 (归一化 0-1)
  height: number;   // 高度 (归一化 0-1)
  confidence: number; // 置信度 0-1
}

/** 面部关键点 (468点, MediaPipe FaceMesh 拓扑) */
export interface FaceLandmark {
  index: number;
  x: number;  // 归一化 0-1
  y: number;  // 归一化 0-1
  z: number;  // 归一化 0-1 (深度)
}

/** 面部区域索引映射 (FaceMesh 468点) */
export const FACE_REGIONS = {
  /** 左眼轮廓 */
  leftEye: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
  /** 右眼轮廓 */
  rightEye: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398],
  /** 鼻梁/鼻翼 */
  nose: [1, 2, 98, 327, 4, 5, 6, 168, 197, 195, 5, 4, 45, 275, 220, 115],
  /** 嘴唇外轮廓 */
  lips: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95],
  /** 下颌线 */
  jawline: [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454],
  /** 左眉 */
  leftBrow: [46, 53, 52, 65, 55, 70, 63, 105, 66, 107],
  /** 右眉 */
  rightBrow: [276, 283, 282, 295, 285, 300, 293, 334, 296, 336],
};

/**
 * 基于图像内容的启发式人脸检测（模拟路径）
 * 在真实AI模型不可用时使用图像统计信息估算人脸区域
 */
export function detectFaceHeuristic(
  imageData: ImageData
): FaceBox | null {
  const { data, width, height } = imageData;
  const len = data.length;

  // 简单肤色检测启发式: 统计肤色调像素的质心
  let skinCount = 0;
  let sumX = 0, sumY = 0;
  let minX = width, maxX = 0, minY = height, maxY = 0;

  for (let i = 0; i < len; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // 肤色调判断 (简化: R > G > B 且 R 在合理范围)
    const isSkinTone =
      r > 95 && g > 40 && b > 20 &&
      r > g && g > b &&
      Math.abs(r - g) > 15;

    if (isSkinTone) {
      const x = (i / 4) % width;
      const y = Math.floor((i / 4) / width);
      sumX += x;
      sumY += y;
      skinCount++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (skinCount < width * height * 0.005) return null; // 肤色区域太小

  const cx = sumX / skinCount / width;
  const cy = sumY / skinCount / height;
  const bw = Math.max((maxX - minX) / width, 0.12);
  const bh = Math.max((maxY - minY) / height, 0.15);

  return {
    x: clamp(cx, 0.1, 0.9),
    y: clamp(cy, 0.1, 0.9),
    width: clamp(bw, 0.08, 0.6),
    height: clamp(bh, 0.1, 0.7),
    confidence: Math.min(skinCount / (width * height * 0.02), 0.9),
  };
}

/**
 * 基于人脸边界框生成模拟468点关键点
 * 使用比例模型近似真实面部结构
 */
export function generateFaceLandmarks(box: FaceBox): FaceLandmark[] {
  const landmarks: FaceLandmark[] = [];
  const cx = box.x;
  const cy = box.y;
  const hw = box.width * 0.5;
  const hh = box.height * 0.5;

  // 基于统计比例的面部关键点模板
  // 真实项目会使用 FaceMesh 模型输出 468 个 3D 坐标
  const templates: [number, number, number][] = [
    // 鼻尖
    [0.50, 0.52, 0.0],
    // 左眼中心
    [0.38, 0.38, -0.02],
    // 右眼中心
    [0.62, 0.38, -0.02],
    // 嘴唇中心
    [0.50, 0.68, 0.01],
    // 左嘴角
    [0.42, 0.68, 0.01],
    // 右嘴角
    [0.58, 0.68, 0.01],
    // 下巴尖
    [0.50, 0.85, 0.03],
    // 左眉中心
    [0.36, 0.30, -0.03],
    // 右眉中心
    [0.64, 0.30, -0.03],
    // 额头中心
    [0.50, 0.20, -0.04],
  ];

  // 填充468点: 对模板进行插值
  for (let i = 0; i < 468; i++) {
    const t = i / 467;
    const seedIdx = Math.floor(t * (templates.length - 1));
    const nextIdx = Math.min(seedIdx + 1, templates.length - 1);
    const frac = t * (templates.length - 1) - seedIdx;

    const [tx, ty, tz] = templates[seedIdx];
    const [nx, ny, nz] = templates[nextIdx];

    // 添加微小的随机偏移来模拟非模板点
    const jitterX = (Math.sin(i * 7.3 + 1.1) * 0.03);
    const jitterY = (Math.cos(i * 5.7 + 0.8) * 0.03);

    const rx = tx + (nx - tx) * frac + jitterX;
    const ry = ty + (ny - ty) * frac + jitterY;
    const rz = tz + (nz - tz) * frac;

    landmarks.push({
      index: i,
      x: clamp(cx + (rx - 0.5) * hw * 2, 0, 1),
      y: clamp(cy + (ry - 0.5) * hh * 2, 0, 1),
      z: rz,
    });
  }

  return landmarks;
}

/**
 * 检测人脸并返回关键点（含降级路径）
 */
export async function detectFaceWithLandmarks(
  imageData: ImageData
): Promise<{ box: FaceBox; landmarks: FaceLandmark[] } | null> {
  // 尝试真实 ONNX 推理（如果模型已加载）
  // 当前阶段走启发式降级路径
  const box = detectFaceHeuristic(imageData);
  if (!box) return null;

  const landmarks = generateFaceLandmarks(box);
  return { box, landmarks };
}

/** 是否是肤色像素 */
export function isSkinPixel(r: number, g: number, b: number): boolean {
  return (
    r > 95 && g > 40 && b > 20 &&
    r > g && g > b &&
    Math.abs(r - g) > 15 &&
    r > 100
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
