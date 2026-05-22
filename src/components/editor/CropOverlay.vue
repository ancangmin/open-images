<template>
  <div
    class="crop-overlay-container"
    ref="containerRef"
    @mousedown="handleBgMouseDown"
  >
    <svg class="crop-svg" v-if="parentWidth > 0 && parentHeight > 0">
      <!-- 镂空黑色半透明遮罩 -->
      <path :d="maskPath" fill="rgba(10, 10, 12, 0.65)" fill-rule="evenodd" />

      <!-- 九宫格辅助线 -->
      <g class="crop-grid-lines">
        <!-- 外边框 -->
        <rect
          :x="box.x"
          :y="box.y"
          :width="box.w"
          :height="box.h"
          fill="none"
          stroke="rgba(255,255,255,0.8)"
          stroke-width="1.5"
        />
        <!-- 横向三等分 -->
        <line :x1="box.x" :y1="box.y + box.h / 3" :x2="box.x + box.w" :y2="box.y + box.h / 3" stroke="rgba(255,255,255,0.35)" stroke-width="1" stroke-dasharray="3 3" />
        <line :x1="box.x" :y1="box.y + box.h * 2 / 3" :x2="box.x + box.w" :y2="box.y + box.h * 2 / 3" stroke="rgba(255,255,255,0.35)" stroke-width="1" stroke-dasharray="3 3" />
        <!-- 纵向三等分 -->
        <line :x1="box.x + box.w / 3" :y1="box.y" :x2="box.x + box.w / 3" :y2="box.y + box.h" stroke="rgba(255,255,255,0.35)" stroke-width="1" stroke-dasharray="3 3" />
        <line :x1="box.x + box.w * 2 / 3" :y1="box.y" :x2="box.x + box.w * 2 / 3" :y2="box.y + box.h" stroke="rgba(255,255,255,0.35)" stroke-width="1" stroke-dasharray="3 3" />
      </g>

      <!-- 8 方向拖拽手柄 (粗白角线与边缘线，具有绝佳触感) -->
      <!-- 4个角 -->
      <path :d="`M ${box.x} ${box.y + 18} L ${box.x} ${box.y} L ${box.x + 18} ${box.y}`" stroke="#ffffff" stroke-width="4" fill="none" class="handle nw" @mousedown.stop="startDrag($event, 'nw')" />
      <path :d="`M ${box.x + box.w - 18} ${box.y} L ${box.x + box.w} ${box.y} L ${box.x + box.w} ${box.y + 18}`" stroke="#ffffff" stroke-width="4" fill="none" class="handle ne" @mousedown.stop="startDrag($event, 'ne')" />
      <path :d="`M ${box.x} ${box.y + box.h - 18} L ${box.x} ${box.y + box.h} L ${box.x + 18} ${box.y + box.h}`" stroke="#ffffff" stroke-width="4" fill="none" class="handle sw" @mousedown.stop="startDrag($event, 'sw')" />
      <path :d="`M ${box.x + box.w - 18} ${box.y + box.h} L ${box.x + box.w} ${box.y + box.h} L ${box.x + box.w} ${box.y + box.h - 18}`" stroke="#ffffff" stroke-width="4" fill="none" class="handle se" @mousedown.stop="startDrag($event, 'se')" />

      <!-- 4条边 -->
      <line :x1="box.x + box.w/2 - 10" :y1="box.y" :x2="box.x + box.w/2 + 10" :y2="box.y" stroke="#ffffff" stroke-width="4" class="handle n" @mousedown.stop="startDrag($event, 'n')" />
      <line :x1="box.x + box.w/2 - 10" :y1="box.y + box.h" :x2="box.x + box.w/2 + 10" :y2="box.y + box.h" stroke="#ffffff" stroke-width="4" class="handle s" @mousedown.stop="startDrag($event, 's')" />
      <line :x1="box.x" :y1="box.y + box.h/2 - 10" :x2="box.x" :y2="box.y + box.h/2 + 10" stroke="#ffffff" stroke-width="4" class="handle w" @mousedown.stop="startDrag($event, 'w')" />
      <line :x1="box.x + box.w" :y1="box.y + box.h/2 - 10" :x2="box.x + box.w" :y2="box.y + box.h/2 + 10" stroke="#ffffff" stroke-width="4" class="handle e" @mousedown.stop="startDrag($event, 'e')" />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import { useEditorStore } from '../../stores/editor';
import { storeToRefs } from 'pinia';

const editorStore = useEditorStore();
const { transform } = storeToRefs(editorStore);

const containerRef = ref<HTMLDivElement | null>(null);
const parentWidth = ref(0);
const parentHeight = ref(0);

// 裁剪框物理尺寸和坐标 (像素)
const box = reactive({ x: 0, y: 0, w: 0, h: 0 });

// 比例锁定设置 (例如 1 代表 1:1，16/9 代表 16:9)
const activeRatio = ref<number | null>(null);

// 解析当前的比例锁定
watch(
  () => transform.value.crop?.aspectRatio,
  (newRatio) => {
    activeRatio.value = newRatio || null;
    if (parentWidth.value > 0) {
      applyRatioConstraint();
    }
  },
  { immediate: true }
);

// 镂空遮罩路径解算
const maskPath = computed(() => {
  const W = parentWidth.value;
  const H = parentHeight.value;
  const x = box.x;
  const y = box.y;
  const w = box.w;
  const h = box.h;
  // 外边框逆时针，内镂空顺时针
  return `M 0 0 H ${W} V ${H} H 0 Z M ${x} ${y} V ${y + h} H ${x + w} V ${y} Z`;
});

// 计算容器尺寸
function updateContainerSize() {
  if (containerRef.value) {
    parentWidth.value = containerRef.value.clientWidth;
    parentHeight.value = containerRef.value.clientHeight;
    
    // 如果 store 里有现成的裁剪范围，则转换为物理像素
    const crop = transform.value.crop;
    if (crop) {
      box.x = crop.x * parentWidth.value;
      box.y = crop.y * parentHeight.value;
      box.w = crop.width * parentWidth.value;
      box.h = crop.height * parentHeight.value;
    } else {
      // 否则默认铺满
      box.x = 0;
      box.y = 0;
      box.w = parentWidth.value;
      box.h = parentHeight.value;
    }
    
    if (activeRatio.value) {
      applyRatioConstraint();
    }
  }
}

// 比例约束规范化
function applyRatioConstraint() {
  if (!activeRatio.value || parentWidth.value <= 0) return;
  const ratio = activeRatio.value;
  
  // 保持裁剪框中心或顶点缩放
  let targetW = box.w;
  let targetH = box.w / ratio;
  
  if (targetH > parentHeight.value) {
    targetH = parentHeight.value;
    targetW = targetH * ratio;
  }
  
  box.w = targetW;
  box.h = targetH;
  
  // 防止越界
  if (box.x + box.w > parentWidth.value) {
    box.x = parentWidth.value - box.w;
  }
  if (box.y + box.h > parentHeight.value) {
    box.y = parentHeight.value - box.h;
  }
}

// 拖拽逻辑支持
let dragType = '';
let startX = 0;
let startY = 0;
let startBox = { x: 0, y: 0, w: 0, h: 0 };

function startDrag(e: MouseEvent, type: string) {
  e.preventDefault();
  dragType = type;
  startX = e.clientX;
  startY = e.clientY;
  startBox = { ...box };
  
  window.addEventListener('mousemove', handleDragMove);
  window.addEventListener('mouseup', handleDragEnd);
}

// 拖拽在页面上移动时的核心逻辑（包含等比限制与坐标边界计算）
function handleDragMove(e: MouseEvent) {
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  const ratio = activeRatio.value;

  if (dragType === 'move') {
    // 整体移动
    let nx = startBox.x + dx;
    let ny = startBox.y + dy;
    nx = Math.max(0, Math.min(parentWidth.value - box.w, nx));
    ny = Math.max(0, Math.min(parentHeight.value - box.h, ny));
    box.x = nx;
    box.y = ny;
    return;
  }

  // 计算边界修改
  let x = startBox.x;
  let y = startBox.y;
  let w = startBox.w;
  let h = startBox.h;

  const minSize = 40; // 最小裁剪框大小

  if (ratio) {
    // 比例锁定模式拉伸
    if (dragType === 'se') {
      const scale = Math.max((w + dx) / w, (h + dy) / h);
      const nw = Math.min(parentWidth.value - x, Math.max(minSize, w * scale));
      box.w = nw;
      box.h = nw / ratio;
    } else if (dragType === 'nw') {
      const scale = Math.max((w - dx) / w, (h - dy) / h);
      const nw = Math.max(minSize, w * scale);
      const nx = startBox.x + startBox.w - nw;
      const ny = startBox.y + startBox.h - nw / ratio;
      if (nx >= 0 && ny >= 0) {
        box.x = nx;
        box.y = ny;
        box.w = nw;
        box.h = nw / ratio;
      }
    } else if (dragType === 'ne') {
      const scale = Math.max((w + dx) / w, (h - dy) / h);
      const nw = Math.max(minSize, w * scale);
      const ny = startBox.y + startBox.h - nw / ratio;
      if (x + nw <= parentWidth.value && ny >= 0) {
        box.y = ny;
        box.w = nw;
        box.h = nw / ratio;
      }
    } else if (dragType === 'sw') {
      const scale = Math.max((w - dx) / w, (h + dy) / h);
      const nw = Math.max(minSize, w * scale);
      const nx = startBox.x + startBox.w - nw;
      if (nx >= 0 && y + nw / ratio <= parentHeight.value) {
        box.x = nx;
        box.w = nw;
        box.h = nw / ratio;
      }
    }
  } else {
    // 自由裁剪模式拉伸
    if (dragType.includes('e')) {
      w = Math.max(minSize, Math.min(parentWidth.value - x, w + dx));
    }
    if (dragType.includes('w')) {
      const maxW = x + w;
      x = Math.max(0, Math.min(maxW - minSize, x + dx));
      w = maxW - x;
    }
    if (dragType.includes('s')) {
      h = Math.max(minSize, Math.min(parentHeight.value - y, h + dy));
    }
    if (dragType.includes('n')) {
      const maxH = y + h;
      y = Math.max(0, Math.min(maxH - minSize, y + dy));
      h = maxH - y;
    }
    box.x = x;
    box.y = y;
    box.w = w;
    box.h = h;
  }
}

// 拖拽结束：同步坐标给 Store 并记录历史
function handleDragEnd() {
  window.removeEventListener('mousemove', handleDragMove);
  window.removeEventListener('mouseup', handleDragEnd);

  // 计算百分比
  const px = box.x / parentWidth.value;
  const py = box.y / parentHeight.value;
  const pw = box.w / parentWidth.value;
  const ph = box.h / parentHeight.value;

  transform.value.crop = {
    x: px,
    y: py,
    width: pw,
    height: ph,
    aspectRatio: activeRatio.value || undefined,
  };

  // 记录到撤销栈
  editorStore.pushHistory('剪裁照片', 'crop');
}

// 点击背景实现拖拽移动整框
function handleBgMouseDown(e: MouseEvent) {
  // 检查是否点在裁剪框内侧以移动裁剪框
  const rect = containerRef.value?.getBoundingClientRect();
  if (!rect) return;
  const clickX = e.clientX - rect.left;
  const clickY = e.clientY - rect.top;

  if (
    clickX > box.x &&
    clickX < box.x + box.w &&
    clickY > box.y &&
    clickY < box.y + box.h
  ) {
    startDrag(e, 'move');
  }
}

// 窗口大小变化或重新挂载时修正位置
const resizeObserver = new ResizeObserver(() => {
  updateContainerSize();
});

onMounted(() => {
  updateContainerSize();
  if (containerRef.value) {
    resizeObserver.observe(containerRef.value);
  }
});

onUnmounted(() => {
  resizeObserver.disconnect();
  window.removeEventListener('mousemove', handleDragMove);
  window.removeEventListener('mouseup', handleDragEnd);
});

// 监听外界对 crop 重置的响应
watch(
  () => transform.value.crop,
  (newCrop) => {
    if (!newCrop && parentWidth.value > 0) {
      box.x = 0;
      box.y = 0;
      box.w = parentWidth.value;
      box.h = parentHeight.value;
    }
  }
);
</script>

<style scoped>
.crop-overlay-container {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  overflow: hidden;
  user-select: none;
}
.crop-svg {
  width: 100%;
  height: 100%;
  display: block;
}

/* 锚点手柄样式，增大高光与鼠标感知区域 */
.handle {
  cursor: pointer;
  pointer-events: visiblePainted;
}
.handle.nw, .handle.se {
  cursor: nwse-resize;
}
.handle.ne, .handle.sw {
  cursor: nesw-resize;
}
.handle.n, .handle.s {
  cursor: ns-resize;
}
.handle.w, .handle.e {
  cursor: ew-resize;
}
</style>
