// ============================================
// 智绘 — 单调三次样条插值算法 (Monotone Cubic Spline)
// 防止传统 Hermite 或贝塞尔曲线在控制点剧烈变化时过冲抖动
// ============================================

export interface Point {
  x: number;
  y: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * 将任意数量控制点（通常 2~10 点）插值映射为 0~255 的 256 位离散查找表 (LUT)
 */
export function interpolateMonotoneCubicSpline(points: Point[]): Uint8Array {
  const n = points.length;
  const lut = new Uint8Array(256);

  // 防御：点不足时直接进行标准线性映射
  if (n < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  // 1. 严格升序排序
  const pts = [...points].sort((a, b) => a.x - b.x);

  // 2. 计算区间差 dx 与斜率 ms
  const dx = new Float32Array(n - 1);
  const ms = new Float32Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    if (dx[i] === 0) dx[i] = 1e-6; // 防止零除
    ms[i] = (pts[i + 1].y - pts[i].y) / dx[i];
  }

  // 3. 切线斜率估计 (使用 Fritsch-Carlson 标准中点斜率)
  const tangents = new Float32Array(n);
  tangents[0] = ms[0];
  tangents[n - 1] = ms[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = (ms[i - 1] + ms[i]) * 0.5;
  }

  // 4. 强加单调约束：平滑修正，去除由于切线变化产生的上下震荡
  for (let i = 0; i < n - 1; i++) {
    if (ms[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const alpha = tangents[i] / ms[i];
      const beta = tangents[i + 1] / ms[i];
      const h = alpha * alpha + beta * beta;
      if (h > 9.0) {
        const t = 3.0 / Math.sqrt(h);
        tangents[i] = t * alpha * ms[i];
        tangents[i + 1] = t * beta * ms[i];
      }
    }
  }

  // 5. 循环插值求解每一阶整数亮度
  for (let x = 0; x < 256; x++) {
    // 边界钳位
    if (x <= pts[0].x) {
      lut[x] = clamp(pts[0].y, 0, 255);
      continue;
    }
    if (x >= pts[n - 1].x) {
      lut[x] = clamp(pts[n - 1].y, 0, 255);
      continue;
    }

    // 寻找区间
    let i = 0;
    while (i < n - 1 && x > pts[i + 1].x) {
      i++;
    }

    const h = dx[i];
    const t = (x - pts[i].x) / h;
    const a = tangents[i] * h - (pts[i + 1].y - pts[i].y);
    const b = -tangents[i + 1] * h + (pts[i + 1].y - pts[i].y);

    const y = (1 - t) * pts[i].y + t * pts[i + 1].y + t * (1 - t) * (a * (1 - t) + b * t);
    lut[x] = clamp(Math.round(y), 0, 255);
  }

  return lut;
}
