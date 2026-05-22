// ============================================
// 智绘 (ZhiHui) — 编辑器状态管理
// ============================================
import { defineStore } from 'pinia';
import { ref, reactive } from 'vue';
import type { FilterState, TransformState, HSLChannelState, CurvePoint, HistoryEntry, HistorySnapshot, ReshapeParams, HueChannel, ImageFile } from '../types';
import { updatePhotoMetadataInDB } from '../utils/db';
import { EDITOR } from '../utils/constants';

const DEFAULT_FILTERS: FilterState = {
  brightness: 0, contrast: 0, saturation: 0, sepia: 0,
  exposure: 0, temperature: 0, tint: 0,
  highlights: 0, shadows: 0, whites: 0, blacks: 0,
  clarity: 0, sharpness: 0, vignette: 0, grain: 0, dehaze: 0,
};

const DEFAULT_HSL: Record<HueChannel, HSLChannelState> = {
  red:    { hue: 0, saturation: 0, lightness: 0 },
  orange:  { hue: 0, saturation: 0, lightness: 0 },
  yellow:  { hue: 0, saturation: 0, lightness: 0 },
  green:   { hue: 0, saturation: 0, lightness: 0 },
  aqua:    { hue: 0, saturation: 0, lightness: 0 },
  blue:    { hue: 0, saturation: 0, lightness: 0 },
  purple:  { hue: 0, saturation: 0, lightness: 0 },
  magenta: { hue: 0, saturation: 0, lightness: 0 },
};

const DEFAULT_CURVES = {
  rgb:  [{ x: 0, y: 0 }, { x: 255, y: 255 }] as CurvePoint[],
  red:  [{ x: 0, y: 0 }, { x: 255, y: 255 }] as CurvePoint[],
  green:[{ x: 0, y: 0 }, { x: 255, y: 255 }] as CurvePoint[],
  blue: [{ x: 0, y: 0 }, { x: 255, y: 255 }] as CurvePoint[],
};

const DEFAULT_RESHAPE: ReshapeParams = {
  slimFace: 0,
  bigEyes: 0,
  narrowNose: 0,
  mouthAdjust: 0,
  chinAdjust: 0,
  foreheadAdjust: 0,
};

export const useEditorStore = defineStore('editor', () => {
  const currentImage = ref<ImageFile | null>(null);
  const filters = reactive<FilterState>({ ...DEFAULT_FILTERS });
  const transform = reactive<TransformState>({ rotate: 0, flipX: 1, flipY: 1, crop: null });
  const hsl = reactive<Record<HueChannel, HSLChannelState>>({ ...DEFAULT_HSL });
  const curves = reactive<typeof DEFAULT_CURVES>(JSON.parse(JSON.stringify(DEFAULT_CURVES)));
  const reshape = reactive<ReshapeParams>({ ...DEFAULT_RESHAPE });

  const history = ref<HistoryEntry[]>([]);
  const historyIndex = ref(-1);

  const canUndo = ref(false);
  const canRedo = ref(false);

  // 增加直方图所需的图像数据共享（实时级联）
  const canvasImageData = ref<ImageData | null>(null);

  function openImage(img: ImageFile) {
    currentImage.value = img;
    if (img.is_edited && img.metadata_json) {
      try {
        const meta = JSON.parse(img.metadata_json);
        Object.assign(filters, { ...DEFAULT_FILTERS, ...(meta.filters || {}) });
        Object.assign(transform, { rotate: 0, flipX: 1, flipY: 1, crop: null, ...(meta.transform || {}) });
        Object.assign(hsl, { ...DEFAULT_HSL, ...(meta.hsl || {}) });
        Object.assign(curves, JSON.parse(JSON.stringify(meta.curves || DEFAULT_CURVES)));
        Object.assign(reshape, { ...DEFAULT_RESHAPE, ...(meta.reshape || {}) });
      } catch { resetAll(); }
    } else {
      resetAll();
    }
    clearHistory();
    pushHistory('导入图片', 'filter');
  }

  function closeImage() {
    currentImage.value = null;
    resetAll();
    clearHistory();
    canvasImageData.value = null;
  }

  function resetAll() {
    Object.assign(filters, DEFAULT_FILTERS);
    Object.assign(transform, { rotate: 0, flipX: 1, flipY: 1, crop: null });
    Object.assign(hsl, DEFAULT_HSL);
    Object.assign(curves, JSON.parse(JSON.stringify(DEFAULT_CURVES)));
    Object.assign(reshape, DEFAULT_RESHAPE);
  }

  function resetFilter(key: keyof FilterState) {
    if (key in DEFAULT_FILTERS) {
      (filters as any)[key] = (DEFAULT_FILTERS as any)[key];
    }
  }

  // ── 撤销/重做 (全状态快照) ──
  function pushHistory(label: string, actionType: 'filter' | 'transform' | 'crop' | 'ai' = 'filter') {
    // 丢弃当前指针之后的所有历史记录
    history.value = history.value.slice(0, historyIndex.value + 1);

    // 捕获轻量级参数深拷贝快照
    const snapshot: HistorySnapshot = JSON.parse(
      JSON.stringify({
        filters,
        transform,
        hsl,
        curves,
        reshape,
      })
    );

    history.value.push({
      id: Date.now() + Math.random(),
      actionType,
      label,
      snapshot,
      timestamp: Date.now(),
    });

    if (history.value.length > EDITOR.MAX_HISTORY_STEPS) {
      history.value.shift();
    }
    historyIndex.value = history.value.length - 1;
    updateUndoRedo();
  }

  function undo() {
    if (historyIndex.value <= 0) return; // 0 是初始状态，不能再撤回
    historyIndex.value--;
    const entry = history.value[historyIndex.value];
    if (entry) {
      applySnapshot(entry.snapshot);
    }
    updateUndoRedo();
  }

  function redo() {
    if (historyIndex.value >= history.value.length - 1) return;
    historyIndex.value++;
    const entry = history.value[historyIndex.value];
    if (entry) {
      applySnapshot(entry.snapshot);
    }
    updateUndoRedo();
  }

  function applySnapshot(snapshot: HistorySnapshot) {
    Object.assign(filters, snapshot.filters);
    Object.assign(transform, snapshot.transform);
    Object.assign(hsl, snapshot.hsl);
    Object.assign(curves, JSON.parse(JSON.stringify(snapshot.curves)));
    Object.assign(reshape, snapshot.reshape);
  }

  function clearHistory() {
    history.value = [];
    historyIndex.value = -1;
    updateUndoRedo();
  }

  function updateUndoRedo() {
    canUndo.value = historyIndex.value > 0;
    canRedo.value = historyIndex.value < history.value.length - 1;
  }

  async function saveMetadataToDB() {
    if (!currentImage.value) return;
    const metadata = {
      filters: { ...filters },
      transform: { ...transform },
      hsl: { ...hsl },
      curves: JSON.parse(JSON.stringify(curves)),
      reshape: { ...reshape }
    };
    await updatePhotoMetadataInDB(currentImage.value.id, true, JSON.stringify(metadata));
    currentImage.value.is_edited = 1;
    currentImage.value.metadata_json = JSON.stringify(metadata);
  }

  return {
    currentImage, filters, transform, hsl, curves, reshape,
    history, historyIndex, canUndo, canRedo,
    canvasImageData,
    DEFAULT_FILTERS, DEFAULT_HSL, DEFAULT_CURVES, DEFAULT_RESHAPE,
    openImage, closeImage, resetAll, resetFilter,
    pushHistory, undo, redo, clearHistory,
    saveMetadataToDB,
  };
});
