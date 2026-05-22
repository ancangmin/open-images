// ============================================
// 智绘 — AI 模型管理器
// 下载、缓存、版本管理 ONNX 模型文件
// ============================================

// 模型文件通过 Tauri resource API 或 fetch 访问

export interface ModelInfo {
  slug: string;
  name: string;
  description: string;
  fileName: string;
  expectedSizeBytes: number;
  downloadUrl: string;
  version: string;
  required: boolean;
}

/** 模型清单 */
export const MODEL_REGISTRY: ModelInfo[] = [
  {
    slug: 'mobilenetv2',
    name: 'MobileNetV2 图像分类',
    description: '1000类图像分类模型，用于智能相册分类',
    fileName: 'mobilenet.onnx',
    expectedSizeBytes: 14_000_000,
    downloadUrl: 'https://huggingface.co/onnx-community/MobileNet-v2/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
  {
    slug: 'blazeface',
    name: 'BlazeFace 人脸检测',
    description: '轻量级人脸检测模型，<1MB',
    fileName: 'blazeface.onnx',
    expectedSizeBytes: 500_000,
    downloadUrl: 'https://huggingface.co/onnx-community/BlazeFace/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
  {
    slug: 'facemesh',
    name: 'FaceMesh 468关键点',
    description: 'Google MediaPipe 468点面部关键点检测',
    fileName: 'facemesh.onnx',
    expectedSizeBytes: 2_000_000,
    downloadUrl: 'https://huggingface.co/onnx-community/MediaPipe-FaceMesh/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
  {
    slug: 'u2net',
    name: 'U²-Net 前景分割',
    description: '高质量显著物体检测与前景分割',
    fileName: 'u2net.onnx',
    expectedSizeBytes: 176_000_000,
    downloadUrl: 'https://huggingface.co/onnx-community/U-2-Net/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
];

/** 检查模型是否已缓存 */
export function isModelCached(_slug: string): boolean {
  // 在 Tauri 应用中，通常模型会放在 public/models/ 下
  // 这里先返回 false 以触发降级路径
  // 实际实现在后续阶段通过 Tauri FS API 检查
  return false;
}

/** 获取模型下载进度回调 */
export type ProgressCallback = (received: number, total: number) => void;

/**
 * 模型下载函数（占位）
 * 阶段三后续会通过 Tauri HTTP plugin 或 fetch API 实现断点续传
 */
export async function downloadModel(
  _model: ModelInfo,
  _onProgress?: ProgressCallback
): Promise<void> {
  // TODO: 实现模型下载 + 校验 + 缓存逻辑
  // 当前阶段：所有 ONNX 模型降级为 CPU 模拟路径
  console.warn(`Model download not yet implemented: ${_model.slug}`);
  throw new Error('模型下载功能尚未实现');
}

/** 获取所有模型信息 */
export function getAllModels(): ModelInfo[] {
  return [...MODEL_REGISTRY];
}

/** 按 slug 查找模型 */
export function getModelInfo(slug: string): ModelInfo | undefined {
  return MODEL_REGISTRY.find(m => m.slug === slug);
}
