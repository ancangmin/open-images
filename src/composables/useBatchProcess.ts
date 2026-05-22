// ============================================
// 智绘 — 批量处理引擎
// 多选 + 批量应用配方 + 批量导出
// ============================================

import { ref, computed } from 'vue';
import type { ImageFile, FilterState } from '../types';

export interface BatchExportConfig {
  format: 'jpeg' | 'png' | 'webp';
  quality: number;      // 0-100
  maxWidth?: number;
  maxHeight?: number;
  outputDir?: string;
}

const DEFAULT_EXPORT_CONFIG: BatchExportConfig = {
  format: 'jpeg',
  quality: 90,
};

export function useBatchProcess() {
  const selectedIds = ref<Set<number>>(new Set());
  const isProcessing = ref(false);
  const progress = ref({ current: 0, total: 0 });
  const exportConfig = ref<BatchExportConfig>({ ...DEFAULT_EXPORT_CONFIG });

  const selectedCount = computed(() => selectedIds.value.size);
  const hasSelection = computed(() => selectedIds.value.size > 0);

  function toggleSelect(id: number) {
    const next = new Set(selectedIds.value);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selectedIds.value = next;
  }

  function selectAll(images: ImageFile[]) {
    selectedIds.value = new Set(images.map(i => i.id));
  }

  function clearSelection() {
    selectedIds.value = new Set();
  }

  function isSelected(id: number): boolean {
    return selectedIds.value.has(id);
  }

  /**
   * 批量应用配方到选中的图片
   * 对每张图片将 filters 参数写入其 metadata_json
   */
  async function batchApplyRecipe(
    images: ImageFile[],
    filters: FilterState,
    onApply: (img: ImageFile, filters: FilterState) => Promise<void>,
  ) {
    const targets = images.filter(i => selectedIds.value.has(i.id));
    if (targets.length === 0) return;

    isProcessing.value = true;
    progress.value = { current: 0, total: targets.length };

    for (const img of targets) {
      try {
        await onApply(img, filters);
      } catch (e) {
        console.error(`批量应用失败 [${img.filename}]:`, e);
      }
      progress.value.current++;
    }

    isProcessing.value = false;
    clearSelection();
  }

  /**
   * 批量导出选中图片（使用 Canvas 离屏渲染）
   * 注意：此方法导出原始图片，不应用编辑器滤镜参数。
   * 如需带滤镜导出，请使用编辑器中的"导出图片"功能。
   */
  async function batchExport(
    images: ImageFile[],
    config: BatchExportConfig,
  ): Promise<void> {
    const targets = images.filter(i => selectedIds.value.has(i.id));
    if (targets.length === 0) return;

    isProcessing.value = true;
    progress.value = { current: 0, total: targets.length };

    for (const img of targets) {
      try {
        await exportSingleImage(img, config);
      } catch (e) {
        console.error(`批量导出失败 [${img.filename}]:`, e);
      }
      progress.value.current++;
    }

    isProcessing.value = false;
  }

  return {
    selectedIds, isProcessing, progress, exportConfig,
    selectedCount, hasSelection,
    toggleSelect, selectAll, clearSelection, isSelected,
    batchApplyRecipe, batchExport,
  };
}

/**
 * 导出单张图片（离屏 Canvas 渲染）
 * 应用滤镜到离屏 canvas → toBlob → 触发下载
 */
async function exportSingleImage(
  img: ImageFile,
  config: BatchExportConfig,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'Anonymous';
    image.onload = () => {
      const canvas = document.createElement('canvas');
      let w = image.width, h = image.height;

      if (config.maxWidth && w > config.maxWidth) {
        h = h * (config.maxWidth / w);
        w = config.maxWidth;
      }
      if (config.maxHeight && h > config.maxHeight) {
        w = w * (config.maxHeight / h);
        h = config.maxHeight;
      }

      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Canvas context')); return; }

      ctx.drawImage(image, 0, 0, w, h);

      const mimeMap: Record<string, string> = {
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
      };
      const mimeType = mimeMap[config.format] || 'image/jpeg';

      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('Blob failed')); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const ext = config.format;
        a.href = url;
        a.download = `ZhiHui_Batch_${img.filename.replace(/\.[^.]+$/, '')}.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
        resolve();
      }, mimeType, config.quality / 100);
    };
    image.onerror = () => reject(new Error('Image load failed'));
    image.src = img.src;
  });
}
