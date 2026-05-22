<template>
  <div class="panel-section">
    <div class="section-header">
      <p class="section-title">实时直方图</p>
      <span class="section-hint">{{ channelLabel }}</span>
    </div>
    <div class="histogram-container">
      <canvas ref="histCanvas" class="histogram-canvas" width="256" height="100"></canvas>
    </div>
    <div class="histogram-toggles">
      <button
        v-for="ch in channels"
        :key="ch.key"
        class="hist-toggle"
        :class="{ active: activeChannel === ch.key }"
        @click="activeChannel = ch.key"
      >{{ ch.label }}</button>
    </div>
    <!-- 过曝/欠曝警告 -->
    <div class="warning-row">
      <span class="warn" v-if="hasClipping">⚠ 存在过曝/欠曝区域</span>
      <span class="ok" v-else>✓ 曝光正常</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';

const props = defineProps<{
  /** 传入 ImageData 或 null */
  imageData: ImageData | null;
}>();

const activeChannel = ref<'rgb' | 'r' | 'g' | 'b' | 'l'>('rgb');
const histCanvas = ref<HTMLCanvasElement | null>(null);
const hasClipping = ref(false);

const channels = [
  { key: 'rgb' as const, label: 'RGB' },
  { key: 'r' as const, label: 'R' },
  { key: 'g' as const, label: 'G' },
  { key: 'b' as const, label: 'B' },
  { key: 'l' as const, label: 'L' },
];

const channelLabel = ref('RGB 复合通道');

watch(activeChannel, (ch) => {
  const m: Record<string, string> = { rgb: 'RGB 复合通道', r: '红色通道', g: '绿色通道', b: '蓝色通道', l: '亮度通道' };
  channelLabel.value = m[ch] || '';
  render();
});

onMounted(() => render());
watch(() => props.imageData, render);

function render() {
  const canvas = histCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, 256, 100);
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  ctx.fillRect(0, 0, 256, 100);

  if (!props.imageData) return;

  const data = props.imageData.data;
  const len = data.length;
  const binsR = new Array(256).fill(0);
  const binsG = new Array(256).fill(0);
  const binsB = new Array(256).fill(0);

  for (let i = 0; i < len; i += 4) {
    binsR[data[i]]++;
    binsG[data[i + 1]]++;
    binsB[data[i + 2]]++;
  }

  const maxCount = Math.max(...binsR, ...binsG, ...binsB, 1);

  const drawChannel = (bins: number[], color: string) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (let x = 0; x < 256; x++) {
      const y = 100 - (bins[x] / maxCount) * 100;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  const ch = activeChannel.value;
  if (ch === 'rgb') {
    drawChannel(binsR, 'rgba(239, 68, 68, 0.6)');
    drawChannel(binsG, 'rgba(34, 197, 94, 0.6)');
    drawChannel(binsB, 'rgba(99, 102, 241, 0.6)');
  } else if (ch === 'r') drawChannel(binsR, '#ef4444');
  else if (ch === 'g') drawChannel(binsG, '#22c55e');
  else if (ch === 'b') drawChannel(binsB, '#6366f1');
  else if (ch === 'l') {
    const lumBins = new Array(256).fill(0);
    for (let i = 0; i < len; i += 4) {
      const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      lumBins[Math.floor(l)]++;
    }
    drawChannel(lumBins, 'rgba(255,255,255,0.8)');
  }

  // 过曝/欠曝检测
  const total = len / 4;
  const clipR = (binsR[0] + binsR[255]) / total;
  hasClipping.value = clipR > 0.02;
}
</script>

<style scoped>
.histogram-container {
  border-radius: var(--radius-md);
  overflow: hidden;
  border: 1px solid var(--border-default);
  margin-bottom: var(--space-2);
}
.histogram-canvas {
  width: 100%;
  display: block;
}
.histogram-toggles {
  display: flex;
  gap: var(--space-1);
  margin-bottom: var(--space-2);
}
.hist-toggle {
  flex: 1;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: transparent;
  color: var(--text-disabled);
  cursor: pointer;
  font-size: 11px;
  transition: all var(--duration-fast);
}
.hist-toggle.active {
  background: var(--accent-subtle);
  color: var(--accent-primary);
  border-color: var(--accent-primary);
}
.hist-toggle:hover { color: var(--text-primary); }
.warning-row { font-size: 11px; text-align: center; }
.warn { color: var(--color-warning); }
.ok { color: var(--color-success); }
</style>
