<template>
  <div class="panel-section">
    <div class="section-header">
      <p class="section-title">美颜精修</p>
      <span class="section-hint">双击归零</span>
    </div>
    <SliderControl
      label="磨皮 (Skin Smooth)"
      v-model="localParams.skinSmooth"
      :min="0" :max="100"
      @reset="reset('skinSmooth')"
    />
    <SliderControl
      label="美白 (Whiten)"
      v-model="localParams.whiten"
      :min="0" :max="100"
      @reset="reset('whiten')"
    />
    <SliderControl
      label="亮眼 (Bright Eye)"
      v-model="localParams.brightEye"
      :min="0" :max="100"
      @reset="reset('brightEye')"
    />
    <SliderControl
      label="美牙 (Whiten Teeth)"
      v-model="localParams.whitenTeeth"
      :min="0" :max="100"
      @reset="reset('whitenTeeth')"
    />
    <SliderControl
      label="祛痘祛斑 (Blemish)"
      v-model="localParams.blemishRemoval"
      :min="0" :max="100"
      @reset="reset('blemishRemoval')"
    />
    <button class="btn btn-primary" style="width:100%;margin-top:8px" @click="$emit('apply', { ...localParams })">
      ✨ 应用美颜
    </button>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import SliderControl from '../common/SliderControl.vue';
import type { BeautyParams } from '../../composables/useBeauty';

const localParams = reactive<BeautyParams>({
  skinSmooth: 0, whiten: 0, brightEye: 0,
  whitenTeeth: 0, blemishRemoval: 0,
});

defineEmits<{ apply: [params: BeautyParams] }>();

function reset(key: keyof BeautyParams) {
  (localParams as any)[key] = 0;
}
</script>
