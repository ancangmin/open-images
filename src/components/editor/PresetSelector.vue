<template>
  <div class="panel-section">
    <div class="section-header">
      <p class="section-title">滤镜预设库</p>
      <span class="section-hint">{{ presets.length }} 款</span>
    </div>
    <!-- 类别标签 -->
    <div class="category-tabs">
      <button
        v-for="cat in categories"
        :key="cat"
        class="cat-tab"
        :class="{ active: activeCategory === cat }"
        @click="activeCategory = cat"
      >{{ cat }}</button>
    </div>
    <!-- 预设列表 -->
    <div class="preset-list">
      <button
        v-for="p in filteredPresets"
        :key="p.name"
        class="preset-item"
        @click="$emit('apply', p.filters)"
        :title="p.description"
      >
        <span class="preset-name">{{ p.name }}</span>
        <span class="preset-desc">{{ p.description }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { FILTER_PRESETS, getAllCategories } from '../../utils/presets';
import type { FilterState, PresetCategory } from '../../types';

defineEmits<{
  apply: [filters: Partial<FilterState>];
}>();

const categories = getAllCategories();
const activeCategory = ref<PresetCategory>('胶片');

const filteredPresets = computed(() =>
  FILTER_PRESETS.filter(p => p.category === activeCategory.value)
);

const presets = computed(() => FILTER_PRESETS);
</script>

<style scoped>
.category-tabs {
  display: flex; gap: 4px; margin-bottom: var(--space-3);
  flex-wrap: wrap;
}
.cat-tab {
  padding: 4px 10px; border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: transparent; color: var(--text-disabled);
  cursor: pointer; font-size: 11px;
  transition: all var(--duration-fast);
}
.cat-tab:hover { color: var(--text-primary); border-color: var(--border-hover); }
.cat-tab.active {
  background: var(--accent-subtle); color: var(--accent-primary);
  border-color: var(--accent-primary);
}
.preset-list {
  display: flex; flex-direction: column; gap: 4px;
  max-height: 300px; overflow-y: auto;
}
.preset-item {
  display: flex; flex-direction: column; gap: 2px;
  padding: 10px 12px; border: 1px solid transparent;
  border-radius: var(--radius-md); background: rgba(255,255,255,0.015);
  cursor: pointer; text-align: left;
  transition: all var(--duration-fast);
}
.preset-item:hover {
  background: rgba(255,255,255,0.04);
  border-color: var(--border-default);
}
.preset-name {
  font-size: 12px; font-weight: 600; color: var(--text-primary);
}
.preset-desc {
  font-size: 10px; color: var(--text-disabled);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
</style>
