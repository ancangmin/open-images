<template>
  <div class="panel-section">
    <div class="section-header">
      <p class="section-title">裁剪工具</p>
      <span class="section-hint">{{ selectedRatio || '自由' }}</span>
    </div>
    <div class="ratio-grid">
      <button
        v-for="r in ratios"
        :key="r.label"
        class="ratio-btn"
        :class="{ active: selectedRatio === r.value }"
        @click="selectRatio(r.value)"
      >{{ r.label }}</button>
    </div>
    <button class="btn btn-secondary" style="width:100%;margin-top:8px" @click="$emit('reset')">
      ✂️ 重置裁剪
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const selectedRatio = ref<string | null>(null);

const ratios = [
  { label: '自由', value: null as string | null },
  { label: '1:1', value: '1:1' },
  { label: '4:3', value: '4:3' },
  { label: '3:2', value: '3:2' },
  { label: '16:9', value: '16:9' },
  { label: '9:16', value: '9:16' },
];

function selectRatio(value: string | null) {
  selectedRatio.value = value === selectedRatio.value ? null : value;
  $emit('ratioChange', selectedRatio.value);
}

const $emit = defineEmits<{
  ratioChange: [ratio: string | null];
  reset: [];
}>();
</script>

<style scoped>
.ratio-grid { display: flex; flex-wrap: wrap; gap: 6px; }
.ratio-btn {
  flex: 1; min-width: 52px;
  padding: 6px 10px; border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: transparent; color: var(--text-secondary);
  cursor: pointer; font-size: 12px;
  transition: all var(--duration-fast);
}
.ratio-btn:hover { border-color: var(--border-hover); color: var(--text-primary); }
.ratio-btn.active {
  background: var(--accent-subtle); color: var(--accent-primary);
  border-color: var(--accent-primary);
}
</style>
