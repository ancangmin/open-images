// ============================================
// 智绘 — AI 模型管理器
// 下载、缓存、版本管理 ONNX 模型文件
// ============================================

import { BaseDirectory, exists, mkdir, writeFile, remove } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';
import { convertFileSrc } from '@tauri-apps/api/core';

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
    description: '1000类图像分类模型，用于智能相册归类题材（风景、人像、美食、建筑等）',
    fileName: 'mobilenet.onnx',
    expectedSizeBytes: 13964571,
    downloadUrl: 'https://huggingface.co/onnx-community/MobileNet-v2/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
  {
    slug: 'blazeface',
    name: 'BlazeFace 人脸检测',
    description: '极其轻量的亚毫秒级人脸检测模型，用于识别人脸区域边界框',
    fileName: 'blazeface.onnx',
    expectedSizeBytes: 395995,
    downloadUrl: 'https://huggingface.co/onnx-community/BlazeFace/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
  {
    slug: 'facemesh',
    name: 'FaceMesh 面部网格',
    description: 'Google MediaPipe 468点面部三维关键点定位，磨皮大眼瘦脸核心骨架',
    fileName: 'facemesh.onnx',
    expectedSizeBytes: 2854378,
    downloadUrl: 'https://huggingface.co/onnx-community/MediaPipe-FaceMesh/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
  {
    slug: 'u2net',
    name: 'U²-Net 前景分割',
    description: '高质量显著性主体检测模型，用于一键发丝级人像/静物抠图与天空背景替换',
    fileName: 'u2net.onnx',
    expectedSizeBytes: 176256247,
    downloadUrl: 'https://huggingface.co/onnx-community/U-2-Net/resolve/main/onnx/model.onnx',
    version: '1.0.0',
    required: false,
  },
];

/** 检查模型是否已缓存 */
export async function isModelCached(slug: string): Promise<boolean> {
  const model = getModelInfo(slug);
  if (!model) return false;
  try {
    return await exists(`models/${model.fileName}`, { baseDir: BaseDirectory.AppData });
  } catch (err) {
    console.warn(`[ModelManager] exists check failed for ${slug}:`, err);
    return false;
  }
}

/** 获取模型缓存的绝对路径 */
export async function getModelAbsolutePath(slug: string): Promise<string> {
  const model = getModelInfo(slug);
  if (!model) throw new Error('模型不存在');
  const dataDir = await appDataDir();
  return await join(dataDir, 'models', model.fileName);
}

/** 获取可以直接传给 onnxruntime-web / HTML Element 的安全 Asset 协议 URL */
export async function getModelAssetUrl(slug: string): Promise<string> {
  const absolutePath = await getModelAbsolutePath(slug);
  return convertFileSrc(absolutePath);
}

/** 获取所有模型信息 */
export function getAllModels(): ModelInfo[] {
  return [...MODEL_REGISTRY];
}

/** 按 slug 查找模型 */
export function getModelInfo(slug: string): ModelInfo | undefined {
  return MODEL_REGISTRY.find(m => m.slug === slug);
}

/** 获取模型下载进度回调 */
export type ProgressCallback = (received: number, total: number) => void;

/**
 * 真实的流式模型下载函数，带进度回显与物理磁盘写入
 */
export async function downloadModel(
  model: ModelInfo,
  onProgress?: ProgressCallback
): Promise<void> {
  console.log(`[ModelManager] 开始下载模型: ${model.name} from ${model.downloadUrl}`);
  
  const response = await fetch(model.downloadUrl);
  if (!response.ok) {
    throw new Error(`网络响应错误: ${response.status} ${response.statusText}`);
  }

  const contentLength = response.headers.get('content-length');
  const total = contentLength ? parseInt(contentLength, 10) : model.expectedSizeBytes;

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('未获取到 ReadableStream 响应读取器');
  }

  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.length;
      if (onProgress) {
        onProgress(received, total);
      }
    }
  }

  console.log(`[ModelManager] 下载完成，共获取 ${received} 字节，合并分片中...`);

  // 合并所有分片
  const fullArray = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    fullArray.set(chunk, offset);
    offset += chunk.length;
  }

  // 确保 models 文件夹存在并写入本地
  const dir = 'models';
  try {
    const hasDir = await exists(dir, { baseDir: BaseDirectory.AppData });
    if (!hasDir) {
      await mkdir(dir, { baseDir: BaseDirectory.AppData, recursive: true });
    }
    
    await writeFile(`models/${model.fileName}`, fullArray, { baseDir: BaseDirectory.AppData });
    console.log(`[ModelManager] ${model.name} 写入本地缓存目录成功`);
  } catch (err) {
    console.error(`[ModelManager] 保存模型文件到磁盘失败:`, err);
    throw new Error(`保存模型失败，磁盘写权限不足或空间满: ${err}`);
  }
}

/**
 * 删除本地已缓存的模型，释放磁盘空间
 */
export async function deleteModel(slug: string): Promise<void> {
  const model = getModelInfo(slug);
  if (!model) return;
  try {
    const cached = await isModelCached(slug);
    if (cached) {
      await remove(`models/${model.fileName}`, { baseDir: BaseDirectory.AppData });
      console.log(`[ModelManager] 已成功删除本地模型缓存: ${model.name}`);
    }
  } catch (err) {
    console.error(`[ModelManager] 删除模型缓存失败:`, err);
    throw new Error(`删除模型失败: ${err}`);
  }
}
