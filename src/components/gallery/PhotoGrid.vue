<template>
  <div class="gallery-container">
    <div class="grid-stats">
      共筛选出 {{ images.length }} 张照片
      <span v-if="activeCategory !== '全部'"> (隶属于「{{ activeCategory }}」分类)</span>
    </div>
    <div class="photo-grid">
      <PhotoCard
        v-for="img in images"
        :key="img.id"
        :img="img"
        :isSelected="selectedIds?.has(img.id) ?? false"
        @select="$emit('select', $event)"
        @toggle="$emit('toggleSelect', $event)"
        @tag="$emit('tag', $event)"
        @remove="$emit('remove', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ImageFile } from '../../types';
import PhotoCard from './PhotoCard.vue';

defineProps<{
  images: ImageFile[];
  activeCategory: string;
  selectedIds?: Set<number>;
}>();

defineEmits<{
  select: [img: ImageFile];
  toggleSelect: [id: number];
  tag: [img: ImageFile];
  remove: [img: ImageFile];
}>();
</script>

<style scoped>
.gallery-container { padding: 0 32px 32px 32px; display: flex; flex-direction: column; flex: 1; }
.grid-stats {
  font-size: 12px; color: var(--text-disabled); margin-bottom: 16px; font-weight: 500;
}
.photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;
}
</style>
