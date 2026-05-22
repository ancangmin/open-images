<template>
  <div class="quick-carousel-bar" v-if="images.length > 0">
    <div
      class="carousel-item"
      v-for="img in images"
      :key="img.id"
      :class="{ active: currentId === img.id }"
      @click="$emit('select', img)"
    >
      <img :src="img.src" :alt="img.filename" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ImageFile } from '../../types';

defineProps<{
  images: ImageFile[];
  currentId: number | undefined;
}>();

defineEmits<{
  select: [img: ImageFile];
}>();
</script>

<style scoped>
.quick-carousel-bar {
  height: 84px; width: 100%; max-width: 800px;
  background: rgba(20,20,25,0.4); border: 1px solid var(--border-default);
  backdrop-filter: blur(10px); border-radius: var(--radius-xl);
  margin-top: var(--space-4); display: flex; gap: var(--space-3);
  padding: 10px; overflow-x: auto; align-items: center;
}
.carousel-item {
  width: 64px; height: 64px; border-radius: var(--radius-md);
  overflow: hidden; cursor: pointer; opacity: 0.5;
  transition: all var(--duration-normal); flex-shrink: 0;
  border: 2px solid transparent;
}
.carousel-item:hover { opacity: 0.8; transform: scale(1.05); }
.carousel-item.active {
  opacity: 1; border-color: #a855f7;
  box-shadow: var(--glow-shadow); transform: scale(1.08);
}
.carousel-item img { width: 100%; height: 100%; object-fit: cover; }
</style>
