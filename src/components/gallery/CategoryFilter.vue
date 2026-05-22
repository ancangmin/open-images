<template>
  <div class="category-filter-bar" v-if="images.length > 0">
    <button
      v-for="cat in categories"
      :key="cat"
      :class="{ active: modelValue === cat }"
      @click="$emit('update:modelValue', cat)"
      class="pill-btn"
    >
      {{ cat }}
      <span class="pill-count">{{ getCount(cat) }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { ImageFile } from '../../types';

const props = defineProps<{
  modelValue: string;
  categories: readonly string[];
  images: ImageFile[];
}>();

defineEmits<{ 'update:modelValue': [value: string] }>();

function getCount(cat: string): number {
  if (cat === '全部') return props.images.length;
  if (cat === '未分类')
    return props.images.filter(img => !img.aiTag || img.aiTag === '无法识别' || img.aiTag === '未分类').length;
  return props.images.filter(img => img.aiTag === cat).length;
}
</script>

<style scoped>
.category-filter-bar {
  display: flex; gap: 10px; padding: 24px 32px 10px 32px;
  overflow-x: auto; white-space: nowrap;
}
.pill-btn {
  background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04);
  color: var(--text-secondary); padding: 8px 16px; border-radius: 99px;
  cursor: pointer; font-size: 13px; font-weight: 500;
  display: flex; align-items: center; gap: 8px;
  transition: all var(--duration-normal) var(--easing-standard);
}
.pill-btn:hover {
  background: rgba(255,255,255,0.06); color: var(--text-primary);
  border-color: rgba(255,255,255,0.1);
}
.pill-btn.active {
  background: var(--accent-gradient); color: white; border-color: transparent;
  box-shadow: 0 4px 12px rgba(168,85,247,0.25); font-weight: 600;
}
.pill-count {
  font-size: 10px; background: rgba(255,255,255,0.12);
  padding: 1px 6px; border-radius: 10px;
}
.pill-btn.active .pill-count { background: rgba(0,0,0,0.15); }
</style>
