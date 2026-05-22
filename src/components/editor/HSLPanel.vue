<template>
  <div class="panel-section hsl-panel-container">
    <div class="section-header">
      <p class="section-title">HSL 独立色彩微调</p>
      <button class="btn-reset-subtle" @click="resetCurrentHSL">重置当前色</button>
    </div>

    <!-- 8色圆形色彩选择盘 -->
    <div class="hue-selector">
      <button
        v-for="color in hslColors"
        :key="color.key"
        :class="['hue-color-dot', color.key, { active: activeHue === color.key }]"
        :style="{ '--dot-color': color.hex }"
        @click="activeHue = color.key"
        :title="color.label"
      >
        <span class="dot-inner"></span>
      </button>
    </div>

    <!-- 选中色相名称 -->
    <div class="active-hue-title">
      <span class="color-badge" :style="{ background: currentColorHex + '22', color: currentColorHex }">
        ●
      </span>
      <span>{{ currentHueLabel }} 独立控制</span>
    </div>

    <!-- 3维调节滑杆 -->
    <div class="hsl-sliders" v-if="currentHSLState">
      <SliderControl
        label="色相偏移 (Hue)"
        v-model="currentHSLState.hue"
        :min="-180"
        :max="180"
        @change="onChange('色相')"
        @reset="handleReset('hue', '色相')"
      />
      <SliderControl
        label="饱和度 (Saturation)"
        v-model="currentHSLState.saturation"
        :min="-100"
        :max="100"
        @change="onChange('饱和度')"
        @reset="handleReset('saturation', '饱和度')"
      />
      <SliderControl
        label="明度 (Lightness)"
        v-model="currentHSLState.lightness"
        :min="-100"
        :max="100"
        @change="onChange('明度')"
        @reset="handleReset('lightness', '明度')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useEditorStore } from '../../stores/editor';
import SliderControl from '../common/SliderControl.vue';
import type { HueChannel } from '../../types';

const editorStore = useEditorStore();
const activeHue = ref<HueChannel>('red');

const hslColors = [
  { key: 'red',     label: '红色', hex: '#ff4444' },
  { key: 'orange',  label: '橙色', hex: '#ff9f43' },
  { key: 'yellow',  label: '黄色', hex: '#feca57' },
  { key: 'green',   label: '绿色', hex: '#1dd1a1' },
  { key: 'aqua',    label: '青色', hex: '#00d2d3' },
  { key: 'blue',    label: '蓝色', hex: '#54a0ff' },
  { key: 'purple',  label: '紫色', hex: '#a29bfe' },
  { key: 'magenta', label: '洋红', hex: '#fd79a8' },
] as const;

const currentHueLabel = computed(() => {
  return hslColors.find(c => c.key === activeHue.value)?.label || '';
});

const currentColorHex = computed(() => {
  return hslColors.find(c => c.key === activeHue.value)?.hex || '#ffffff';
});

const currentHSLState = computed(() => {
  return editorStore.hsl[activeHue.value];
});

function resetCurrentHSL() {
  const state = currentHSLState.value;
  if (state) {
    state.hue = 0;
    state.saturation = 0;
    state.lightness = 0;
    editorStore.pushHistory(`重置${currentHueLabel.value}通道`);
  }
}

function onChange(dimension: string) {
  editorStore.pushHistory(`调整${currentHueLabel.value}${dimension}`);
}

function handleReset(dimension: 'hue' | 'saturation' | 'lightness', dimensionLabel: string) {
  if (currentHSLState.value) {
    currentHSLState.value[dimension] = 0;
    editorStore.pushHistory(`归零${currentHueLabel.value}${dimensionLabel}`);
  }
}
</script>

<style scoped>
.hsl-panel-container {
  display: flex; flex-direction: column; gap: var(--space-3);
}
.btn-reset-subtle {
  background: transparent; border: none; color: var(--accent-primary);
  font-size: 11px; cursor: pointer; padding: 2px 6px;
  border-radius: var(--radius-sm); transition: background var(--duration-fast);
}
.btn-reset-subtle:hover { background: var(--accent-subtle); }

/* 8色选择盘 */
.hue-selector {
  display: flex; justify-content: space-between; align-items: center;
  background: rgba(255,255,255,0.02); padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md); border: 1px solid var(--border-default);
}
.hue-color-dot {
  width: 22px; height: 22px; border-radius: 50%; border: 2px solid transparent;
  background: var(--dot-color); cursor: pointer; display: flex;
  justify-content: center; align-items: center; padding: 0;
  box-shadow: 0 4px 8px rgba(0,0,0,0.3); transition: all var(--duration-fast);
}
.hue-color-dot:hover {
  transform: scale(1.15);
}
.hue-color-dot.active {
  border-color: #ffffff; transform: scale(1.2);
  box-shadow: 0 0 12px var(--dot-color);
}
.dot-inner {
  width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,0.3);
  opacity: 0; transition: opacity var(--duration-fast);
}
.hue-color-dot.active .dot-inner {
  opacity: 1;
}

/* 标题徽章 */
.active-hue-title {
  display: flex; align-items: center; gap: var(--space-2);
  font-size: 13px; font-weight: 600; padding: 2px 0;
}
.color-badge {
  font-size: 14px; display: inline-flex; align-items: center;
  justify-content: center; width: 22px; height: 22px; border-radius: 4px;
}

.hsl-sliders {
  display: flex; flex-direction: column; gap: var(--space-2);
}
</style>
