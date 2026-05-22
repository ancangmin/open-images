<template>
  <div class="panel-section curve-editor-container">
    <div class="section-header">
      <p class="section-title">RGB 曲线编辑器</p>
      <button class="btn-reset-subtle" @click="resetCurve">重置曲线</button>
    </div>

    <!-- 通道选择器 -->
    <div class="channel-tabs">
      <button
        v-for="ch in channels"
        :key="ch.key"
        :class="['channel-tab-btn', ch.key, { active: activeChannel === ch.key }]"
        @click="activeChannel = ch.key"
      >
        {{ ch.label }}
      </button>
    </div>

    <!-- 曲线 SVG 主编辑区 -->
    <div
      class="curve-canvas-wrapper"
      ref="svgWrapperRef"
      @mousedown="handleCanvasMouseDown"
    >
      <svg
        viewBox="0 0 256 256"
        class="curve-svg"
      >
        <!-- 背景辅助虚线网格 -->
        <line x1="64" y1="0" x2="64" y2="256" class="grid-line" />
        <line x1="128" y1="0" x2="128" y2="256" class="grid-line" />
        <line x1="192" y1="0" x2="192" y2="256" class="grid-line" />
        <line x1="0" y1="64" x2="256" y2="64" class="grid-line" />
        <line x1="0" y1="128" x2="256" y2="128" class="grid-line" />
        <line x1="0" y1="192" x2="256" y2="192" class="grid-line" />
        
        <!-- 基准对角虚线 -->
        <line x1="0" y1="256" x2="256" y2="0" class="diagonal-line" />

        <!-- 实时样条插值折线 (256个点) -->
        <polyline
          :points="polylinePoints"
          fill="none"
          :class="['curve-line', activeChannel]"
          stroke-width="2.5"
        />

        <!-- 控制圆点群 -->
        <circle
          v-for="(pt, idx) in currentPoints"
          :key="idx"
          :cx="pt.x"
          :cy="256 - pt.y"
          r="6"
          :class="['ctrl-point', activeChannel, { active: activePointIndex === idx }]"
          @mousedown.stop="handlePointMouseDown($event, idx)"
          @dblclick.stop="deletePoint(idx)"
        />
      </svg>
    </div>

    <p class="hint-text">
      💡 提示：点击曲线添加控制点，拖拽圆点调节，双击圆点删除。
    </p>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import { useEditorStore } from '../../stores/editor';
import { interpolateMonotoneCubicSpline, type Point } from '../../utils/spline';

const editorStore = useEditorStore();
const activeChannel = ref<'rgb' | 'red' | 'green' | 'blue'>('rgb');
const activePointIndex = ref<number | null>(null);
const svgWrapperRef = ref<HTMLDivElement | null>(null);

const channels = [
  { key: 'rgb',   label: 'RGB' },
  { key: 'red',   label: '红' },
  { key: 'green', label: '绿' },
  { key: 'blue',  label: '蓝' },
] as const;

/** 获取当前激活通道的所有控制点 */
const currentPoints = computed(() => {
  return editorStore.curves[activeChannel.value];
});

/** 依靠 CPU 侧高保真单调三次样条生成的 SVG 渲染点串 */
const polylinePoints = computed(() => {
  const lut = interpolateMonotoneCubicSpline(currentPoints.value);
  const pts: string[] = [];
  for (let x = 0; x < 256; x++) {
    pts.push(`${x},${256 - lut[x]}`);
  }
  return pts.join(' ');
});

/** 重置当前通道的曲线 */
function resetCurve() {
  editorStore.curves[activeChannel.value] = [
    { x: 0, y: 0 },
    { x: 255, y: 255 }
  ];
  editorStore.pushHistory(`重置${activeChannel.value.toUpperCase()}曲线`);
}

/** 鼠标按下控制点准备拖拽 */
function handlePointMouseDown(e: MouseEvent, idx: number) {
  e.preventDefault();
  activePointIndex.value = idx;
  window.addEventListener('mousemove', handleMouseMove);
  window.addEventListener('mouseup', handleMouseUp);
}

/** 鼠标在画布上按下，如果没有点中已有控制点，则创建新点 */
function handleCanvasMouseDown(e: MouseEvent) {
  if (!svgWrapperRef.value) return;
  const rect = svgWrapperRef.value.getBoundingClientRect();
  
  // 转换到 0-255 SVG 坐标空间
  const x = Math.round(((e.clientX - rect.left) / rect.width) * 255);
  const y = Math.round((1 - (e.clientY - rect.top) / rect.height) * 255);
  
  // 边缘钳位
  const cx = Math.max(0, Math.min(255, x));
  const cy = Math.max(0, Math.min(255, y));

  const pts = currentPoints.value;
  
  // 检查是否点在某个已有控制点附近 (阈值设定为 8 px)
  const clickToleranceIdx = pts.findIndex(pt => {
    return Math.abs(pt.x - cx) < 8 && Math.abs(pt.y - cy) < 8;
  });

  if (clickToleranceIdx !== -1) {
    // 已经有了，直接进入拖拽
    activePointIndex.value = clickToleranceIdx;
  } else {
    // 新增点，防止两端点插入
    if (cx <= 5 || cx >= 250) return;
    
    const newPt: Point = { x: cx, y: cy };
    const updated = [...pts, newPt].sort((a, b) => a.x - b.x);
    editorStore.curves[activeChannel.value] = updated;
    
    // 定位到新增点的 index 进行同步拖拽
    activePointIndex.value = updated.findIndex(pt => pt.x === cx);
  }

  window.addEventListener('mousemove', handleMouseMove);
  window.addEventListener('mouseup', handleMouseUp);
}

/** 鼠标移动处理拖拽计算 */
function handleMouseMove(e: MouseEvent) {
  if (activePointIndex.value === null || !svgWrapperRef.value) return;
  
  const rect = svgWrapperRef.value.getBoundingClientRect();
  const x = Math.round(((e.clientX - rect.left) / rect.width) * 255);
  const y = Math.round((1 - (e.clientY - rect.top) / rect.height) * 255);

  const cx = Math.max(0, Math.min(255, x));
  const cy = Math.max(0, Math.min(255, y));

  const idx = activePointIndex.value;
  const pts = [...currentPoints.value];
  
  if (idx === 0) {
    // 左端点：x 固定为 0，仅可调 y
    pts[0] = { x: 0, y: cy };
  } else if (idx === pts.length - 1) {
    // 右端点：x 固定为 255，仅可调 y
    pts[pts.length - 1] = { x: 255, y: cy };
  } else {
    // 中间点：限制其 x 轴活动在前后点之间，防止穿梭导致多值映射
    const minX = pts[idx - 1].x + 2;
    const maxX = pts[idx + 1].x - 2;
    pts[idx] = {
      x: Math.max(minX, Math.min(maxX, cx)),
      y: cy
    };
  }

  editorStore.curves[activeChannel.value] = pts;
}

/** 拖动完成注销事件 */
function handleMouseUp() {
  activePointIndex.value = null;
  window.removeEventListener('mousemove', handleMouseMove);
  window.removeEventListener('mouseup', handleMouseUp);
  editorStore.pushHistory(`调整${activeChannel.value.toUpperCase()}曲线`);
}

/** 双击圆点删除 */
function deletePoint(idx: number) {
  const pts = currentPoints.value;
  // 首尾两点不能删除
  if (idx === 0 || idx === pts.length - 1) return;
  editorStore.curves[activeChannel.value] = pts.filter((_, i) => i !== idx);
  activePointIndex.value = null;
  editorStore.pushHistory(`删除${activeChannel.value.toUpperCase()}曲线控制点`);
}

onUnmounted(() => {
  window.removeEventListener('mousemove', handleMouseMove);
  window.removeEventListener('mouseup', handleMouseUp);
});
</script>

<style scoped>
.curve-editor-container {
  display: flex; flex-direction: column; gap: var(--space-3);
}
.btn-reset-subtle {
  background: transparent; border: none; color: var(--accent-primary);
  font-size: 11px; cursor: pointer; padding: 2px 6px;
  border-radius: var(--radius-sm); transition: background var(--duration-fast);
}
.btn-reset-subtle:hover { background: var(--accent-subtle); }

/* 通道按钮 */
.channel-tabs {
  display: flex; background: rgba(255,255,255,0.03);
  border-radius: var(--radius-md); padding: 2px; gap: 2px;
  border: 1px solid var(--border-default);
}
.channel-tab-btn {
  flex: 1; border: none; background: transparent; padding: 5px 0;
  font-size: 11px; color: var(--text-disabled); cursor: pointer;
  border-radius: var(--radius-sm); font-weight: 500;
  transition: all var(--duration-fast);
}
.channel-tab-btn:hover { color: var(--text-primary); }

.channel-tab-btn.active.rgb { background: rgba(255,255,255,0.1); color: var(--text-primary); }
.channel-tab-btn.active.red { background: rgba(239,68,68,0.15); color: #ef4444; }
.channel-tab-btn.active.green { background: rgba(34,197,94,0.15); color: #22c55e; }
.channel-tab-btn.active.blue { background: rgba(59,130,246,0.15); color: #3b82f6; }

/* SVG 画布区 */
.curve-canvas-wrapper {
  aspect-ratio: 1; width: 100%; background: #121214;
  border-radius: var(--radius-md); border: 1px solid var(--border-default);
  position: relative; cursor: crosshair; overflow: hidden;
  box-shadow: inset 0 4px 12px rgba(0,0,0,0.5);
}
.curve-svg {
  width: 100%; height: 100%; display: block;
}

/* 虚线网格 */
.grid-line {
  stroke: rgba(255,255,255,0.05); stroke-dasharray: 4 4;
}
.diagonal-line {
  stroke: rgba(255,255,255,0.08); stroke-dasharray: 2 2;
}

/* 曲线路径 */
.curve-line {
  transition: stroke var(--duration-fast);
}
.curve-line.rgb { stroke: var(--text-primary); }
.curve-line.red { stroke: #ef4444; }
.curve-line.green { stroke: #22c55e; }
.curve-line.blue { stroke: #3b82f6; }

/* 控制点 */
.ctrl-point {
  fill: #1e1e24; stroke-width: 2.5; cursor: pointer;
  transition: r 0.15s, fill 0.15s;
}
.ctrl-point.rgb { stroke: var(--text-primary); }
.ctrl-point.red { stroke: #ef4444; }
.ctrl-point.green { stroke: #22c55e; }
.ctrl-point.blue { stroke: #3b82f6; }

.ctrl-point:hover, .ctrl-point.active {
  r: 8; fill: var(--accent-primary);
}

.hint-text {
  font-size: 10px; color: var(--text-disabled); text-align: center; margin: 0;
}
</style>
