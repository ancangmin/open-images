<template>
  <div class="panel-section">
    <div class="section-header">
      <p class="section-title">专业调色参数</p>
      <span class="section-hint">双击数值归零</span>
    </div>

    <SliderControl
      label="曝光 (Exposure)"
      v-model="filters.exposure"
      :min="-200" :max="200" :step="1"
      suffix="%"
      @change="onChange('曝光')"
      @reset="handleReset('exposure', '曝光')"
    />
    <SliderControl
      label="色温 (Temperature)"
      v-model="filters.temperature"
      :min="-100" :max="100"
      suffix="K"
      @change="onChange('色温')"
      @reset="handleReset('temperature', '色温')"
    />
    <SliderControl
      label="色调 (Tint)"
      v-model="filters.tint"
      :min="-100" :max="100"
      @change="onChange('色调')"
      @reset="handleReset('tint', '色调')"
    />
    <SliderControl
      label="高光 (Highlights)"
      v-model="filters.highlights"
      :min="-100" :max="100"
      @change="onChange('高光')"
      @reset="handleReset('highlights', '高光')"
    />
    <SliderControl
      label="阴影 (Shadows)"
      v-model="filters.shadows"
      :min="-100" :max="100"
      @change="onChange('阴影')"
      @reset="handleReset('shadows', '阴影')"
    />
    <SliderControl
      label="白色色阶 (Whites)"
      v-model="filters.whites"
      :min="-100" :max="100"
      @change="onChange('白色色阶')"
      @reset="handleReset('whites', '白色色阶')"
    />
    <SliderControl
      label="黑色色阶 (Blacks)"
      v-model="filters.blacks"
      :min="-100" :max="100"
      @change="onChange('黑色色阶')"
      @reset="handleReset('blacks', '黑色色阶')"
    />
    <SliderControl
      label="清晰度 (Clarity)"
      v-model="filters.clarity"
      :min="-100" :max="100"
      @change="onChange('清晰度')"
      @reset="handleReset('clarity', '清晰度')"
    />
    <SliderControl
      label="锐度 (Sharpness)"
      v-model="filters.sharpness"
      :min="0" :max="100"
      @change="onChange('锐度')"
      @reset="handleReset('sharpness', '锐度')"
    />
    <SliderControl
      label="暗角 (Vignette)"
      v-model="filters.vignette"
      :min="-100" :max="100"
      @change="onChange('暗角')"
      @reset="handleReset('vignette', '暗角')"
    />
    <SliderControl
      label="颗粒 (Grain)"
      v-model="filters.grain"
      :min="0" :max="100"
      @change="onChange('颗粒')"
      @reset="handleReset('grain', '颗粒')"
    />
    <SliderControl
      label="去雾 (Dehaze)"
      v-model="filters.dehaze"
      :min="-100" :max="100"
      @change="onChange('去雾')"
      @reset="handleReset('dehaze', '去雾')"
    />
  </div>
</template>

<script setup lang="ts">
import { toRefs } from 'vue';
import { useEditorStore } from '../../stores/editor';
import SliderControl from '../common/SliderControl.vue';
import type { FilterState } from '../../types';

const editorStore = useEditorStore();
const { filters } = toRefs(editorStore);

function onChange(label: string) {
  editorStore.pushHistory(`调整${label}`);
}

function handleReset(key: keyof FilterState, label: string) {
  editorStore.resetFilter(key);
  editorStore.pushHistory(`归零${label}`);
}
</script>
