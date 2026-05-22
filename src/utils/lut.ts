// ============================================
// 智绘 — LUT 颜色查找表解析与应用
// 支持 .cube / .3dl 格式
// ============================================

/** LUT 三维查找表数据结构 */
export interface LUT3D {
  title: string;
  /** 每个维度的大小 (通常 17, 33, 65) */
  size: number;
  /** 平坦的 RGB 数据数组，长度为 size^3 × 3 */
  data: Float32Array;
  /** 输入域最小值 (通常 0.0) */
  domainMin: [number, number, number];
  /** 输入域最大值 (通常 1.0) */
  domainMax: [number, number, number];
}

/**
 * 解析 .cube 格式 LUT 文件
 * 格式说明:
 *   TITLE "name"
 *   LUT_3D_SIZE 33
 *   DOMAIN_MIN 0.0 0.0 0.0
 *   DOMAIN_MAX 1.0 1.0 1.0
 *   0.000000 0.000000 0.000000
 *   0.000000 0.000000 0.030303
 *   ...
 */
export function parseCubeLUT(content: string): LUT3D {
  const lines = content.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  let title = 'Untitled';
  let size = 33;
  const domainMin: [number, number, number] = [0, 0, 0];
  const domainMax: [number, number, number] = [1, 1, 1];
  const floatValues: number[] = [];

  for (const line of lines) {
    if (line.startsWith('TITLE')) {
      title = line.replace(/^TITLE\s+/i, '').replace(/"/g, '').trim();
    } else if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1]) || 33;
    } else if (line.startsWith('DOMAIN_MIN')) {
      const parts = line.split(/\s+/).slice(1);
      domainMin[0] = parseFloat(parts[0]) || 0;
      domainMin[1] = parseFloat(parts[1]) || 0;
      domainMin[2] = parseFloat(parts[2]) || 0;
    } else if (line.startsWith('DOMAIN_MAX')) {
      const parts = line.split(/\s+/).slice(1);
      domainMax[0] = parseFloat(parts[0]) || 1;
      domainMax[1] = parseFloat(parts[1]) || 1;
      domainMax[2] = parseFloat(parts[2]) || 1;
    } else {
      // 数据行 (R G B 浮点数)
      const parts = line.split(/\s+/).filter(Boolean);
      if (parts.length >= 3) {
        floatValues.push(parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2]));
      }
    }
  }

  return {
    title,
    size,
    data: new Float32Array(floatValues),
    domainMin,
    domainMax,
  };
}

/**
 * 将 LUT 应用到 ImageData (三线性插值)
 */
export function applyLUT(imageData: ImageData, lut: LUT3D, intensity: number = 1.0): ImageData {
  if (intensity <= 0) return imageData;

  const { data, width: _w, height: _h } = imageData;
  const size = lut.size;
  const lutData = lut.data;
  const maxIdx = size - 1;

  const dMin = lut.domainMin;
  const dMax = lut.domainMax;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;

    // 映射到 LUT 域
    r = dMin[0] + r * (dMax[0] - dMin[0]);
    g = dMin[1] + g * (dMax[1] - dMin[1]);
    b = dMin[2] + b * (dMax[2] - dMin[2]);

    // 映射到 [0, size-1] 索引空间
    r = r * maxIdx;
    g = g * maxIdx;
    b = b * maxIdx;

    // 三线性插值获取输出
    const r0 = Math.floor(r), r1 = Math.min(r0 + 1, maxIdx);
    const g0 = Math.floor(g), g1 = Math.min(g0 + 1, maxIdx);
    const b0 = Math.floor(b), b1 = Math.min(b0 + 1, maxIdx);
    const dr = r - r0, dg = g - g0, db = b - b0;

    // 8个角点索引
    const c000 = lutIndex(r0, g0, b0, size);
    const c100 = lutIndex(r1, g0, b0, size);
    const c010 = lutIndex(r0, g1, b0, size);
    const c110 = lutIndex(r1, g1, b0, size);
    const c001 = lutIndex(r0, g0, b1, size);
    const c101 = lutIndex(r1, g0, b1, size);
    const c011 = lutIndex(r0, g1, b1, size);
    const c111 = lutIndex(r1, g1, b1, size);

    for (let ch = 0; ch < 3; ch++) {
      const v = lutData[c000 + ch] * (1 - dr) * (1 - dg) * (1 - db) +
               lutData[c100 + ch] * dr * (1 - dg) * (1 - db) +
               lutData[c010 + ch] * (1 - dr) * dg * (1 - db) +
               lutData[c110 + ch] * dr * dg * (1 - db) +
               lutData[c001 + ch] * (1 - dr) * (1 - dg) * db +
               lutData[c101 + ch] * dr * (1 - dg) * db +
               lutData[c011 + ch] * (1 - dr) * dg * db +
               lutData[c111 + ch] * dr * dg * db;

      // 混合原始值与 LUT 输出
      data[i + ch] = clamp(
        Math.round(data[i + ch] * (1 - intensity) + v * 255 * intensity),
        0, 255
      );
    }
  }

  return imageData;
}

function lutIndex(r: number, g: number, b: number, size: number): number {
  return (r + g * size + b * size * size) * 3;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * 将 LUT 转换为 JSON 可持久化格式
 */
export function serializeLUT(lut: LUT3D): string {
  return JSON.stringify({
    title: lut.title,
    size: lut.size,
    data: Array.from(lut.data),
    domainMin: lut.domainMin,
    domainMax: lut.domainMax,
  });
}

/**
 * 从 JSON 反序列化 LUT
 */
export function deserializeLUT(json: string): LUT3D {
  const obj = JSON.parse(json);
  return {
    title: obj.title,
    size: obj.size,
    data: new Float32Array(obj.data),
    domainMin: obj.domainMin,
    domainMax: obj.domainMax,
  };
}
