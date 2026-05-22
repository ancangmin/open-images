<template>
  <div>
    <!-- 一键美颜 -->
    <div class="panel-section">
      <div class="section-header">
        <p class="section-title">AI 一键美颜</p>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-bottom:8px" @click="$emit('autoBeauty')" :disabled="processing">
        <span>{{ processing ? '⚡ 处理中...' : '🤖 一键智能美颜' }}</span>
      </button>
      <p class="hint-text" v-if="!faceDetected">
        ⚠ 未检测到人脸，AI美颜需要先进行人脸检测
      </p>
      <p class="hint-text ok" v-else>
        ✓ 已检测到人脸区域
      </p>
    </div>

    <!-- 美颜子面板 -->
    <BeautyPanel @apply="$emit('applyBeauty', $event)" />

    <!-- 面部重塑子面板 -->
    <FaceReshape @apply="$emit('applyReshape', $event)" />
  </div>
</template>

<script setup lang="ts">
import BeautyPanel from './BeautyPanel.vue';
import FaceReshape from './FaceReshape.vue';
import type { BeautyParams } from '../../composables/useBeauty';
import type { ReshapeParams } from '../../composables/useFaceReshape';

defineProps<{
  faceDetected?: boolean;
  processing?: boolean;
}>();

defineEmits<{
  autoBeauty: [];
  applyBeauty: [params: BeautyParams];
  applyReshape: [params: ReshapeParams];
}>();
</script>

<style scoped>
.hint-text {
  font-size: 11px; text-align: center; color: var(--color-warning); margin: 4px 0;
}
.hint-text.ok { color: var(--color-success); }
</style>
