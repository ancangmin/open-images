// ============================================
// 智绘 — EXIF 元数据读取
// 基于 JPEG/PNG 二进制头部解析 (前端实现)
// 阶段四后续可通过 Tauri Rust 端调用 exif crate
// ============================================

export interface ExifData {
  make?: string;
  model?: string;
  aperture?: string;
  shutterSpeed?: string;
  iso?: number;
  focalLength?: string;
  focalLength35mm?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  dateTaken?: string;
  orientation?: number;
  flash?: string;
  exposureBias?: string;
  meteringMode?: string;
  software?: string;
  copyright?: string;
  imageWidth?: number;
  imageHeight?: number;
}

/**
 * 解析 JPEG EXIF 数据 (简易二进制解析)
 * 从 ArrayBuffer 中提取 TIFF/EXIF 段
 */
export async function parseExifFromBuffer(buffer: ArrayBuffer): Promise<ExifData | null> {
  const view = new DataView(buffer);
  const data = new Uint8Array(buffer);

  // 检查 JPEG SOI marker
  if (view.getUint16(0, false) !== 0xFFD8) return null;

  let offset = 2;
  while (offset < data.length - 1) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    // APP1 (EXIF)
    if (marker === 0xFFE1) {
      const length = view.getUint16(offset, false);
      offset += 2;

      // 检查 Exif 标识符
      const exifId = String.fromCharCode(...data.slice(offset, offset + 4));
      if (exifId === 'Exif') {
        offset += 6; // Exif\0\0
        return parseTIFF(data, offset);
      }
      offset += length - 2;
    } else if (marker >= 0xFFE0 && marker <= 0xFFEF) {
      // Other APP markers
      const length = view.getUint16(offset, false);
      offset += length;
    } else if (marker === 0xFFD9) {
      break; // EOI
    } else if ((marker & 0xFF00) === 0xFF00) {
      // Other markers without length
    } else {
      break;
    }
  }

  return null;
}

function parseTIFF(data: Uint8Array, tiffOffset: number): ExifData {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const littleEndian = view.getUint16(tiffOffset, false) === 0x4949;

  const check = view.getUint16(tiffOffset + 2, littleEndian);
  if (check !== 0x002A) return {};

  const ifd0Offset = view.getUint32(tiffOffset + 4, littleEndian);
  const ifd0 = parseIFD(data, tiffOffset + ifd0Offset, tiffOffset, littleEndian);
  const result = extractExifTags(ifd0, data, tiffOffset, littleEndian);

  return result;
}

function parseIFD(
  data: Uint8Array,
  ifdOffset: number,
  tiffBase: number,
  littleEndian: boolean,
): Map<number, { type: number; count: number; value: number | Uint8Array }> {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const entries = view.getUint16(ifdOffset, littleEndian);
  const ifd = new Map<number, any>();

  for (let i = 0; i < entries; i++) {
    const entryOffset = ifdOffset + 2 + i * 12;
    const tag = view.getUint16(entryOffset, littleEndian);
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);

    const typeSizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    const typeSize = typeSizes[type] || 1;
    const totalSize = count * typeSize;

    let value: number | Uint8Array;
    if (totalSize <= 4) {
      const valOffset = entryOffset + 8;
      if (type === 3) {
        value = view.getUint16(valOffset, littleEndian);
      } else if (type === 4) {
        value = view.getUint32(valOffset, littleEndian);
      } else {
        value = view.getUint32(valOffset, littleEndian);
      }
    } else {
      const dataOffset = tiffBase + view.getUint32(entryOffset + 8, littleEndian);
      value = data.slice(dataOffset, dataOffset + totalSize);
    }

    ifd.set(tag, { type, count, value });
  }

  return ifd;
}

// EXIF 标签编号映射 (常用)
const EXIF_TAGS: Record<number, keyof ExifData> = {
  0x010F: 'make',
  0x0110: 'model',
  0x0112: 'orientation',
  0x829A: 'shutterSpeed',
  0x829D: 'aperture',
  0x8827: 'iso',
  0x920A: 'focalLength',
  0xA405: 'focalLength35mm',
  0x9003: 'dateTaken',
  0x9209: 'flash',
  0x9204: 'exposureBias',
  0x9207: 'meteringMode',
  0x0131: 'software',
  0x8298: 'copyright',
  0xA002: 'imageWidth',
  0xA003: 'imageHeight',
};

function extractExifTags(
  ifd: Map<number, any>,
  data: Uint8Array,
  _tiffBase: number,
  littleEndian: boolean,
): ExifData {
  const result: ExifData = {};
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  for (const [tag, { type, value }] of ifd) {
    const key = EXIF_TAGS[tag];
    if (!key) continue;

    if (type === 2) {
      // ASCII string
      const bytes = value instanceof Uint8Array ? value : new Uint8Array([value & 0xFF]);
      const str = new TextDecoder().decode(bytes).replace(/\0+$/, '');
      (result as Record<string, string>)[key] = str;
    } else if (type === 3 || type === 4) {
      const num = typeof value === 'number' ? value : 0;
      if (tag === 0x8827) {
        // ISO
        result.iso = num;
      } else if (tag === 0x0112) {
        result.orientation = num;
      } else if (tag === 0x9209) {
        result.flash = num ? 'Fired' : 'No Flash';
      } else if (tag === 0x829A) {
        // Shutter speed: APEX to seconds
        result.shutterSpeed = `1/${Math.round(Math.pow(2, num))}`;
      } else if (tag === 0x829D) {
        // Aperture: APEX to f-number
        result.aperture = `f/${Math.pow(2, num / 2).toFixed(1)}`;
      } else if (tag === 0x920A) {
        result.focalLength = `${num}mm`;
      } else if (tag === 0x9204) {
        result.exposureBias = `${num > 0 ? '+' : ''}${num}`;
      } else {
        (result as Record<string, string>)[key] = String(num);
      }
    } else if (type === 5) {
      // Rational
      if (tag === 0x829A && value instanceof Uint8Array && value.length >= 8) {
        const num = view.getUint32(0, littleEndian);
        const den = view.getUint32(4, littleEndian);
        if (den > 0) result.shutterSpeed = `${num}/${den}s`;
      }
    }
  }

  return result;
}

/**
 * 从图片文件路径读取 EXIF (使用 fetch + ArrayBuffer)
 */
export async function readExifFromFile(src: string): Promise<ExifData | null> {
  try {
    const response = await fetch(src);
    const buffer = await response.arrayBuffer();
    return await parseExifFromBuffer(buffer);
  } catch {
    return null;
  }
}
