// ============================================
// 智绘 (ZhiHui) — 共享类型定义
// ============================================

import type { PhotoRecord, RecipeRecord } from '../utils/db';

/** 色相通道（8 个标准色相分区） */
export type HueChannel = 'red' | 'orange' | 'yellow' | 'green' | 'aqua' | 'blue' | 'purple' | 'magenta';

/** RGB 曲线控制点 */
export interface CurvePoint {
  x: number;  // 输入值 0-255
  y: number;  // 输出值 0-255
}

/** 裁剪矩形 */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio?: number;
}

/** 人脸形变参数 */
export interface ReshapeParams {
  slimFace: number;
  bigEyes: number;
  narrowNose: number;
  mouthAdjust: number;
  chinAdjust: number;
  foreheadAdjust: number;
}

/** 操作历史快照 */
export interface HistorySnapshot {
  filters: FilterState;
  transform: TransformState;
  hsl: Record<HueChannel, HSLChannelState>;
  curves: {
    rgb: CurvePoint[];
    red: CurvePoint[];
    green: CurvePoint[];
    blue: CurvePoint[];
  };
  reshape: ReshapeParams;
}

/** 操作历史条目 */
export interface HistoryEntry {
  id: number;
  actionType: 'filter' | 'transform' | 'crop' | 'ai';
  label: string;
  snapshot: HistorySnapshot;
  timestamp: number;
}

/** 滤镜参数状态 */
export interface FilterState {
  brightness: number;
  contrast: number;
  saturation: number;
  sepia: number;
  exposure: number;
  temperature: number;
  tint: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  clarity: number;
  sharpness: number;
  vignette: number;
  grain: number;
  dehaze: number;
}

/** 几何变换状态 */
export interface TransformState {
  rotate: number;
  flipX: number;
  flipY: number;
  crop: CropRect | null;
}

/** HSL 各通道参数 */
export interface HSLChannelState {
  hue: number;
  saturation: number;
  lightness: number;
}

/** 图片文件信息（扩展数据库记录） */
export interface ImageFile extends PhotoRecord {
  src: string;
  rating?: number;
  flag?: 'picked' | 'rejected' | 'none';
  qualityIssues?: string[];
  diagnosticStatus?: 'pending' | 'completed' | 'failed';
}

/** EXIF 元数据 */
export interface ExifData {
  make?: string;
  model?: string;
  aperture?: string;
  shutterSpeed?: string;
  iso?: number;
  focalLength?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  dateTaken?: string;
}

/** Toast 通知类型 */
export type ToastType = 'success' | 'warning' | 'error' | 'info';

/** Toast 通知 */
export interface ToastMessage {
  id: number;
  type: ToastType;
  message: string;
}

/** 配方（扩展数据库记录） */
export interface Recipe extends RecipeRecord {
  description?: string;
  previewThumbnail?: string;
  category?: string;
}

/** 内置滤镜预设分类 */
export type PresetCategory = '胶片' | '电影' | '复古' | '清新' | '黑白' | '人像';

/** 滤镜预设 */
export interface FilterPreset {
  name: string;
  category: PresetCategory;
  description: string;
  filters: Partial<FilterState>;
}
