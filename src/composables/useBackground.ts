// ============================================
// 智绘 — 背景虚化与背景替换
// 基于深度估计模拟 (CPU 降级路径)
// ============================================

/**
 * 模拟背景虚化 (简易景深效果)
 * 基于图像中心径向距离 + 边缘检测近似前景
 */
export function applyBackgroundBlur(
  imageData: ImageData,
  blurRadius: number = 0,
  focusRadius: number = 0.4,  // 清晰区域半径 (归一化 0-1)
): ImageData {
  if (blurRadius <= 0) return imageData;

  const { data, width, height } = imageData;
  const src = new Uint8ClampedArray(data);
  const cx = width / 2, cy = height / 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x - cx) / (width / 2);
      const dy = (y - cy) / (height / 2);
      const distFromCenter = Math.sqrt(dx * dx + dy * dy);

      // 中心区域保持清晰，外围逐渐模糊
      const blurFactor = Math.max(0, Math.min(1, (distFromCenter - focusRadius) / (1 - focusRadius)));

      if (blurFactor <= 0) continue;

      const idx = (y * width + x) * 4;
      const radius = Math.round(blurRadius * blurFactor * 10);
      if (radius < 1) continue;

      // 盒式模糊（简化）
      let sumR = 0, sumG = 0, sumB = 0, count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nIdx = (ny * width + nx) * 4;
          sumR += src[nIdx];
          sumG += src[nIdx + 1];
          sumB += src[nIdx + 2];
          count++;
        }
      }
      if (count > 0) {
        const alpha = blurFactor * 0.7;
        data[idx]     = src[idx]     * (1 - alpha) + (sumR / count) * alpha;
        data[idx + 1] = src[idx + 1] * (1 - alpha) + (sumG / count) * alpha;
        data[idx + 2] = src[idx + 2] * (1 - alpha) + (sumB / count) * alpha;
      }
    }
  }

  return imageData;
}

/** 边缘增强背景虚化: 用梯度识别前景边界 */
export function applySmartBlur(
  imageData: ImageData,
  blurRadius: number = 0,
  edgeThreshold: number = 30,
): ImageData {
  if (blurRadius <= 0) return imageData;

  const { data, width, height } = imageData;
  const src = new Uint8ClampedArray(data);

  // 计算边缘强度 (Sobel)
  const edgeMap = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      // 简单梯度
      const gx = Math.abs(
        ((src[((y) * width + (x + 1)) * 4] + src[((y) * width + (x + 1)) * 4 + 1] + src[((y) * width + (x + 1)) * 4 + 2]) / 3) -
        ((src[((y) * width + (x - 1)) * 4] + src[((y) * width + (x - 1)) * 4 + 1] + src[((y) * width + (x - 1)) * 4 + 2]) / 3)
      );
      const gy = Math.abs(
        ((src[((y + 1) * width + x) * 4] + src[((y + 1) * width + x) * 4 + 1] + src[((y + 1) * width + x) * 4 + 2]) / 3) -
        ((src[((y - 1) * width + x) * 4] + src[((y - 1) * width + x) * 4 + 1] + src[((y - 1) * width + x) * 4 + 2]) / 3)
      );
      edgeMap[y * width + x] = Math.sqrt(gx * gx + gy * gy);
    }
  }

  // 应用模糊但保留强边缘
  const radius = Math.round(blurRadius * 10);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const edge = edgeMap[y * width + x];
      if (edge > edgeThreshold) continue; // 边缘清晰区跳过

      const idx = (y * width + x) * 4;
      let sumR = 0, sumG = 0, sumB = 0, count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nEdge = edgeMap[ny * width + nx];
          if (nEdge > edgeThreshold) continue; // 不强模糊高边缘
          const nIdx = (ny * width + nx) * 4;
          sumR += src[nIdx]; sumG += src[nIdx + 1]; sumB += src[nIdx + 2];
          count++;
        }
      }
      if (count > 0) {
        data[idx]     = sumR / count;
        data[idx + 1] = sumG / count;
        data[idx + 2] = sumB / count;
      }
    }
  }

  return imageData;
}

/**
 * 背景替换: 基于色彩距离的简易前景分割
 * 将近似纯色背景（如绿幕/蓝天/白墙）的像素替换为新背景
 */
export function replaceBackground(
  imageData: ImageData,
  targetColor: [number, number, number],  // 要替换的背景色 RGB
  newBackground: [number, number, number] | null,  // 新背景 (null = 透明)
  tolerance: number = 60,  // 色彩距离容差
  feather: number = 5,    // 羽化边缘像素
): ImageData {
  const { data, width, height } = imageData;
  const [tr, tg, tb] = targetColor;

  // 计算每个像素与目标背景色的色差
  const alphaMap = new Float32Array(width * height);
  for (let i = 0; i < data.length; i += 4) {
    const idx = i / 4;
    const dr = data[i] - tr, dg = data[i + 1] - tg, db = data[i + 2] - tb;
    const colorDist = Math.sqrt(dr * dr + dg * dg + db * db);
    // 映射到 [0, 1] alpha (1 = 前景保留, 0 = 背景替换)
    alphaMap[idx] = clamp((colorDist - (tolerance - feather)) / feather, 0, 1);
  }

  // 应用 alpha 替换
  for (let i = 0; i < data.length; i += 4) {
    const a = alphaMap[i / 4];
    if (newBackground) {
      const [nr, ng, nb] = newBackground;
      data[i]     = Math.round(data[i] * a + nr * (1 - a));
      data[i + 1] = Math.round(data[i + 1] * a + ng * (1 - a));
      data[i + 2] = Math.round(data[i + 2] * a + nb * (1 - a));
    } else {
      // 透明: 设置 alpha 通道
      data[i + 3] = Math.round(a * 255);
    }
  }

  return imageData;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
