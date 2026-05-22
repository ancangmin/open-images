<template>
  <Topbar :title="`✨ 工作台 / ${editorStore.currentImage?.filename || '未选择图片'}`">
    <template #actions>
      <button class="btn btn-secondary" @click="undo" :disabled="!editorStore.canUndo" title="Ctrl+Z">
        ↩ 撤销
      </button>
      <button class="btn btn-secondary" @click="redo" :disabled="!editorStore.canRedo" title="Ctrl+Shift+Z">
        ↪ 重做
      </button>
      <button class="btn btn-primary" v-if="editorStore.currentImage" @click="saveMetadata">
        💾 保存到相册
      </button>
      <button class="btn btn-secondary" v-if="editorStore.currentImage" @click="saveRecipe">
        💾 新建配方
      </button>
      <button class="btn btn-secondary" @click="resetAll">重置</button>
      <button class="btn btn-primary" v-if="editorStore.currentImage" @click="exportImage">
        导出图片
      </button>
    </template>
  </Topbar>

  <div class="editor-layout">
    <!-- 中间画布区 -->
    <div class="canvas-workspace">
      <div class="canvas-relative-wrapper">
        <CanvasRenderer ref="canvasRendererRef" />
        <CropOverlay v-if="activeTab === 'crop'" />
      </div>
      <QuickCarousel
        :images="galleryStore.images"
        :currentId="editorStore.currentImage?.id"
        @select="handleSelect"
      />
    </div>

    <!-- 右侧属性面板 (Tab导航) -->
    <aside class="property-panel glassmorphism">
      <div class="panel-header">
        <h3>画面编辑控制台</h3>
        <span class="editor-badge">{{ editorStore.currentImage ? 'Canvas 编辑中' : '未选择图片' }}</span>
      </div>

      <!-- Panel Tab 导航 -->
      <div class="panel-tabs">
        <button v-for="tab in tabs" :key="tab.key"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
          class="panel-tab"
        >{{ tab.label }}</button>
      </div>

      <!-- Tab 0: 调色 -->
      <div v-if="activeTab === 'filters'">
        <div class="panel-section">
          <p class="section-title">底片信息</p>
          <div class="metadata-card">
            <div class="meta-row">
              <span class="meta-label">文件名</span>
              <span class="meta-value" :title="editorStore.currentImage?.filename">{{ editorStore.currentImage?.filename || '-' }}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">AI 分类</span>
              <span class="meta-value highlight" @click="handleTagChange">{{ editorStore.currentImage?.aiTag || '未分类' }} 🏷️</span>
            </div>
          </div>
        </div>

        <GeometryPanel @rotate="rotate" @flip-x="flipX" @flip-y="flipY" />

        <!-- 精美二级子 Tab (高级调色切换) -->
        <div class="color-sub-tabs">
          <button
            :class="{ active: activeColorSubTab === 'sliders' }"
            @click="activeColorSubTab = 'sliders'"
            class="sub-tab-btn"
          >🎛️ 参数</button>
          <button
            :class="{ active: activeColorSubTab === 'curves' }"
            @click="activeColorSubTab = 'curves'"
            class="sub-tab-btn"
          >📈 曲线</button>
          <button
            :class="{ active: activeColorSubTab === 'hsl' }"
            @click="activeColorSubTab = 'hsl'"
            class="sub-tab-btn"
          >🎨 HSL</button>
        </div>

        <!-- 参数面板 -->
        <div v-show="activeColorSubTab === 'sliders'">
          <div class="panel-section">
            <div class="section-header">
              <p class="section-title">基础调色</p>
              <span class="section-hint">双击归零</span>
            </div>
            <SliderControl label="亮度" v-model="filters.brightness" :min="-100" :max="100" @change="onChange('亮度')" @reset="handleReset('brightness', '亮度')" />
            <SliderControl label="对比度" v-model="filters.contrast" :min="-100" :max="100" @change="onChange('对比度')" @reset="handleReset('contrast', '对比度')" />
            <SliderControl label="饱和度" v-model="filters.saturation" :min="-100" :max="100" @change="onChange('饱和度')" @reset="handleReset('saturation', '饱和度')" />
            <SliderControl label="复古色温" v-model="filters.sepia" :min="0" :max="100" @change="onChange('复古色温')" @reset="handleReset('sepia', '复古色温')" />
          </div>
          <FilterPanel />
        </div>

        <!-- 曲线面板 -->
        <div v-show="activeColorSubTab === 'curves'">
          <CurveEditor />
        </div>

        <!-- HSL 面板 -->
        <div v-show="activeColorSubTab === 'hsl'">
          <HSLPanel />
        </div>
      </div>

      <!-- Tab 1: 直方图 -->
      <div v-if="activeTab === 'histogram'">
        <HistogramView :imageData="canvasImageData" />
      </div>

      <!-- Tab 2: 裁剪 -->
      <div v-if="activeTab === 'crop'">
        <CropTool @ratio-change="onCropRatio" @reset="onCropReset" />
      </div>

      <!-- Tab 3: 预设 -->
      <div v-if="activeTab === 'presets'">
        <PresetSelector @apply="applyPreset" />
      </div>

      <!-- Tab 4: 人像精修 -->
      <div v-if="activeTab === 'portrait'">
        <PortraitPanel
          :faceDetected="faceDetected"
          :processing="isPortraitProcessing"
          @auto-beauty="handleAutoBeauty"
          @apply-beauty="handleApplyBeauty"
          @apply-reshape="handleApplyReshape"
        />
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useEditorStore } from '../stores/editor';
import { useGalleryStore } from '../stores/gallery';
import { useRecipeStore } from '../stores/recipe';
import { useKeyboard } from '../composables/useKeyboard';
import Topbar from '../components/layout/Topbar.vue';
import CanvasRenderer from '../components/editor/CanvasRenderer.vue';
import QuickCarousel from '../components/editor/QuickCarousel.vue';
import GeometryPanel from '../components/editor/GeometryPanel.vue';
import FilterPanel from '../components/editor/FilterPanel.vue';
import HistogramView from '../components/editor/HistogramView.vue';
import CropTool from '../components/editor/CropTool.vue';
import CropOverlay from '../components/editor/CropOverlay.vue';
import PresetSelector from '../components/editor/PresetSelector.vue';
import PortraitPanel from '../components/portrait/PortraitPanel.vue';
import SliderControl from '../components/common/SliderControl.vue';
import CurveEditor from '../components/editor/CurveEditor.vue';
import HSLPanel from '../components/editor/HSLPanel.vue';
import { detectFaceWithLandmarks } from '../utils/faceDetection';
import { applyBeautyToImageData, type BeautyParams } from '../composables/useBeauty';
import { debounce } from '../utils/debounce';
import type { ReshapeParams } from '../composables/useFaceReshape';
import type { ImageFile, FilterState } from '../types';

const route = useRoute();
const router = useRouter();
const editorStore = useEditorStore();
const { canvasImageData } = storeToRefs(editorStore);
const galleryStore = useGalleryStore();
const recipeStore = useRecipeStore();
const canvasRendererRef = ref<InstanceType<typeof CanvasRenderer> | null>(null);
const activeTab = ref('filters');
const activeColorSubTab = ref<'sliders' | 'curves' | 'hsl'>('sliders');
const tabs = [
  { key: 'filters',   label: '🎨 调色' },
  { key: 'histogram', label: '📊 直方图' },
  { key: 'crop',      label: '✂️ 裁剪' },
  { key: 'presets',   label: '✨ 预设' },
  { key: 'portrait',  label: '👤 人像' },
];

const filters = editorStore.filters;

// 快捷键绑定
useKeyboard([
  { key: 'z', ctrl: true, handler: () => editorStore.undo(), description: '撤销' },
  { key: 'z', ctrl: true, shift: true, handler: () => editorStore.redo(), description: '重做' },
]);

onMounted(async () => {
  await galleryStore.loadPhotos();
  await recipeStore.loadRecipes();
  const id = Number(route.params.id);
  if (id) {
    const img = galleryStore.images.find(i => i.id === id);
    if (img) {
      editorStore.openImage(img);
      setTimeout(() => canvasRendererRef.value?.loadImage(img.src), 100);
    }
  }
});

// 防抖记录历史: 连续拖拽滑块时只在停顿时创建一条历史记录
const debouncedPushHistory = debounce((label: string) => {
  editorStore.pushHistory(label);
}, 200);

function onChange(label: string) {
  debouncedPushHistory(`调整${label}`);
}
function handleReset(key: keyof FilterState, label: string) {
  editorStore.resetFilter(key);
  editorStore.pushHistory(`归零${label}`);
}
function undo() { editorStore.undo(); }
function redo() { editorStore.redo(); }
function rotate() { 
  editorStore.transform.rotate = (editorStore.transform.rotate + 90) % 360; 
  editorStore.pushHistory('旋转照片', 'transform');
}
function flipX() { 
  editorStore.transform.flipX *= -1; 
  editorStore.pushHistory('水平翻转', 'transform');
}
function flipY() { 
  editorStore.transform.flipY *= -1; 
  editorStore.pushHistory('垂直翻转', 'transform');
}
function resetAll() { 
  editorStore.resetAll(); 
  editorStore.pushHistory('重置所有参数', 'filter');
}

async function saveMetadata() {
  await editorStore.saveMetadataToDB();
  alert('✨ 调色参数已保存到相册！');
}

function saveRecipe() {
  const name = prompt('给当前的参数配方起个名字吧：', '我的定制预设配方');
  if (name) {
    recipeStore.saveRecipe(name, JSON.stringify({ ...editorStore.filters }));
  }
}

function exportImage() {
  if (canvasRendererRef.value) {
    const dataUrl = canvasRendererRef.value.exportCanvas();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `ZhiHui_Export_${Date.now()}.png`;
    a.click();
  }
}

function handleSelect(img: ImageFile) {
  editorStore.openImage(img);
  router.replace(`/editor/${img.id}`);
  setTimeout(() => canvasRendererRef.value?.loadImage(img.src), 50);
}

function handleTagChange() {
  if (!editorStore.currentImage) return;
  const img = editorStore.currentImage;
  const newTag = prompt(
    `手动编辑照片「${img.filename}」的分类标签：\n(可选: 风景、建筑、人物、动物、美食、室内、未分类)`,
    img.aiTag || ''
  );
  if (newTag !== null) { galleryStore.manualTag(img, newTag); }
}

function applyPreset(f: Partial<FilterState>) {
  Object.assign(editorStore.filters, f);
}

function onCropRatio(ratioStr: string | null) {
  let numericRatio: number | undefined = undefined;
  if (ratioStr) {
    const parts = ratioStr.split(':');
    if (parts.length === 2) {
      const w = parseFloat(parts[0]);
      const h = parseFloat(parts[1]);
      if (w > 0 && h > 0) {
        numericRatio = w / h;
      }
    }
  }
  
  if (!editorStore.transform.crop) {
    editorStore.transform.crop = {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      aspectRatio: numericRatio
    };
  } else {
    editorStore.transform.crop.aspectRatio = numericRatio;
  }
  
  editorStore.pushHistory(ratioStr ? `锁定裁剪比例为 ${ratioStr}` : '设置为自由裁剪比例', 'crop');
}

function onCropReset() {
  editorStore.transform.crop = null;
  editorStore.pushHistory('重置裁剪', 'crop');
}

// ── 人像精修 (WebGL 2 级联对接) ──
const faceDetected = ref(false);
const isPortraitProcessing = ref(false);

// 监听 WebGL 渲染器内的高性能人脸检测状态
watch(
  () => canvasRendererRef.value?.faceDetected,
  (val) => {
    faceDetected.value = !!val;
  }
);

// 监听路由参数 id 的变化，确保在侧边栏或相册跳转复用组件时正确加载新图片
watch(
  () => route.params.id,
  async (newId) => {
    if (!newId) return;
    const id = Number(newId);
    if (id) {
      if (galleryStore.images.length === 0) {
        await galleryStore.loadPhotos();
      }
      const img = galleryStore.images.find(i => i.id === id);
      if (img) {
        editorStore.openImage(img);
        nextTick(() => {
          canvasRendererRef.value?.loadImage(img.src);
        });
      }
    }
  }
);

// 声明后台磨皮辅助函数（基于原始高保真大图运行双边滤波并作为 WebGL 纹理源上传）
async function applyBeautyCPU(params: BeautyParams) {
  const renderer = canvasRendererRef.value;
  if (!renderer || !editorStore.currentImage) return;

  const tempCanvas = document.createElement('canvas');
  const img = new Image();
  img.crossOrigin = 'Anonymous';

  return new Promise<void>((resolve) => {
    const cleanup = () => {
      img.src = '';
      tempCanvas.width = 0;
      tempCanvas.height = 0;
    };

    img.onload = async () => {
      try {
        tempCanvas.width = img.width;
        tempCanvas.height = img.height;
        const tempCtx = tempCanvas.getContext('2d');
        if (!tempCtx) {
          resolve();
          return;
        }

        tempCtx.drawImage(img, 0, 0);
        const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const result = await detectFaceWithLandmarks(imageData);

        if (result) {
          applyBeautyToImageData(imageData, params, result.box, result.landmarks);
          renderer.updateImageSource(imageData);
          canvasImageData.value = imageData;
        }
      } finally {
        cleanup();
      }
      resolve();
    };
    img.onerror = () => {
      cleanup();
      resolve();
    };
    img.src = editorStore.currentImage!.src;
  });
}

async function handleAutoBeauty() {
  isPortraitProcessing.value = true;
  const defaultBeauty: BeautyParams = {
    skinSmooth: 35,
    whiten: 25,
    brightEye: 20,
    whitenTeeth: 15,
    blemishRemoval: 20,
  };
  await applyBeautyCPU(defaultBeauty);
  isPortraitProcessing.value = false;
}

async function handleApplyBeauty(params: BeautyParams) {
  isPortraitProcessing.value = true;
  await applyBeautyCPU(params);
  isPortraitProcessing.value = false;
}

function handleApplyReshape(params: ReshapeParams) {
  // 极速调用 WebGL 2 GPU TPS 顶点形变引擎，60fps 实时渲染
  canvasRendererRef.value?.applyReshape(params);
}
</script>

<style scoped>
.editor-layout { flex: 1; display: flex; overflow: hidden; }
.canvas-workspace {
  flex: 1; display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  padding: var(--space-5); position: relative;
  background-image: radial-gradient(rgba(255,255,255,0.015) 1.5px, transparent 1.5px);
  background-size: 24px 24px; overflow: hidden;
}
.canvas-relative-wrapper {
  flex: 1; width: 100%; display: flex;
  justify-content: center; align-items: center;
  position: relative; overflow: hidden;
}
.property-panel {
  width: 320px; padding: var(--space-5); overflow-y: auto;
  display: flex; flex-direction: column; flex-shrink: 0; z-index: 10;
}
.panel-header { margin-bottom: var(--space-4); border-bottom: 1px solid var(--border-default); padding-bottom: var(--space-3); }
.panel-header h3 { font-size: 18px; font-weight: 700; margin: 0 0 6px; }
.editor-badge {
  font-size: 10px; background: rgba(99,102,241,0.1); color: #818cf8;
  padding: 2px 8px; border-radius: 4px; font-weight: bold;
}
.panel-tabs {
  display: flex; gap: 4px; margin-bottom: var(--space-4);
  border-bottom: 1px solid var(--border-default); padding-bottom: var(--space-3);
}
.panel-tab {
  flex: 1; padding: 6px 4px; border-radius: var(--radius-sm);
  border: 1px solid transparent; background: transparent;
  color: var(--text-disabled); cursor: pointer; font-size: 11px;
  transition: all var(--duration-fast);
}
.panel-tab:hover { color: var(--text-primary); }
.panel-tab.active {
  background: var(--accent-subtle); color: var(--accent-primary);
  border-color: var(--accent-primary);
}

/* 二级子 Tab 的高端玻璃态样式 */
.color-sub-tabs {
  display: flex; gap: 4px; margin: var(--space-3) 0 var(--space-4);
  background: rgba(255,255,255,0.02); padding: 3px;
  border-radius: var(--radius-md); border: 1px solid var(--border-default);
}
.sub-tab-btn {
  flex: 1; padding: 6px 0; border-radius: var(--radius-sm);
  border: none; background: transparent;
  color: var(--text-disabled); cursor: pointer; font-size: 11px;
  font-weight: 600; transition: all var(--duration-fast);
}
.sub-tab-btn:hover { color: var(--text-primary); }
.sub-tab-btn.active {
  background: var(--accent-primary); color: #ffffff;
  box-shadow: 0 4px 12px rgba(99,102,241,0.25);
}
</style>
