<template>
  <div class="panel-section">
    <div class="section-header">
      <p class="section-title">面部重塑</p>
      <span class="section-hint">双击归零</span>
    </div>
    <SliderControl
      label="瘦脸 (Slim Face)"
      v-model="editorStore.reshape.slimFace"
      :min="0" :max="100"
      @change="onChange('瘦脸')"
      @reset="reset('slimFace', '瘦脸')"
    />
    <SliderControl
      label="大眼 (Big Eyes)"
      v-model="editorStore.reshape.bigEyes"
      :min="0" :max="100"
      @change="onChange('大眼')"
      @reset="reset('bigEyes', '大眼')"
    />
    <SliderControl
      label="窄鼻 (Narrow Nose)"
      v-model="editorStore.reshape.narrowNose"
      :min="0" :max="100"
      @change="onChange('窄鼻')"
      @reset="reset('narrowNose', '窄鼻')"
    />
    <SliderControl
      label="嘴型调整"
      v-model="editorStore.reshape.mouthAdjust"
      :min="-50" :max="50"
      @change="onChange('嘴型调整')"
      @reset="reset('mouthAdjust', '嘴型调整')"
    />
    <SliderControl
      label="下巴调整"
      v-model="editorStore.reshape.chinAdjust"
      :min="-50" :max="50"
      @change="onChange('下巴调整')"
      @reset="reset('chinAdjust', '下巴调整')"
    />
    <SliderControl
      label="额头调整"
      v-model="editorStore.reshape.foreheadAdjust"
      :min="-50" :max="50"
      @change="onChange('额头调整')"
      @reset="reset('foreheadAdjust', '额头调整')"
    />
  </div>
</template>

<script setup lang="ts">
import SliderControl from '../common/SliderControl.vue';
import { useEditorStore } from '../../stores/editor';
import type { ReshapeParams } from '../../composables/useFaceReshape';

const editorStore = useEditorStore();

defineEmits<{ apply: [params: ReshapeParams] }>();

function onChange(label: string) {
  editorStore.pushHistory(`调整${label}`, 'ai');
}

function reset(key: keyof ReshapeParams, label: string) {
  editorStore.reshape[key] = 0;
  editorStore.pushHistory(`重置${label}`, 'ai');
}
</script>
