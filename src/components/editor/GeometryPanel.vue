<template>
  <div class="panel-section">
    <p class="section-title">画面几何重构</p>
    <div class="btn-grid">
      <button class="btn-tool full-width" @click="$emit('rotate')">
        <span class="tool-icon">🔄</span> 旋转 90°
      </button>
      <button class="btn-tool" @click="$emit('flipX')">
        <span class="tool-icon">↔️</span> 水平翻转
      </button>
      <button class="btn-tool" @click="$emit('flipY')">
        <span class="tool-icon">↕️</span> 垂直翻转
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineEmits<{
  rotate: [];
  flipX: [];
  flipY: [];
}>();
</script>
