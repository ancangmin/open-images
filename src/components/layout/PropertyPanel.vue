<template>
  <aside class="property-panel glassmorphism">
    <div class="panel-header">
      <h3>画面编辑控制台</h3>
      <span class="editor-badge">Canvas + WebFilter</span>
    </div>

    <!-- 底片信息 -->
    <div class="panel-section">
      <p class="section-title">底片信息</p>
      <div class="metadata-card">
        <div class="meta-row">
          <span class="meta-label">文件名</span>
          <span class="meta-value" :title="editorStore.currentImage?.filename">
            {{ editorStore.currentImage?.filename || '-' }}
          </span>
        </div>
        <div class="meta-row">
          <span class="meta-label">AI 分类</span>
          <span class="meta-value highlight" @click="$emit('changeTag')">
            {{ editorStore.currentImage?.aiTag || '未分类' }} 🏷️
          </span>
        </div>
        <div class="meta-row">
          <span class="meta-label h-">原图状态</span>
          <span class="meta-value">
            {{ editorStore.currentImage?.is_edited ? '✨ 已编辑' : '📸 原始底片' }}
          </span>
        </div>
      </div>
    </div>

    <!-- 几何变换 -->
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

    <!-- 调色控制区 (基础4项) -->
    <div class="panel-section">
      <div class="section-header">
        <p class="section-title">色彩调色精修</p>
        <span class="section-hint">双击数值可归零</span>
      </div>

      <SliderControl
        label="亮度 (Brightness)"
        v-model="filters.brightness"
        :min="-100" :max="100"
        @reset="reset('brightness')"
      />
      <SliderControl
        label="对比度 (Contrast)"
        v-model="filters.contrast"
        :min="-100" :max="100"
        @reset="reset('contrast')"
      />
      <SliderControl
        label="饱和度 (Saturation)"
        v-model="filters.saturation"
        :min="-100" :max="100"
        @reset="reset('saturation')"
      />
      <SliderControl
        label="复古色温 (Sepia)"
        v-model="filters.sepia"
        :min="0" :max="100"
        @reset="reset('sepia')"
      />
    </div>

    <slot />
  </aside>
</template>

<script setup lang="ts">
import { toRefs } from 'vue';
import { useEditorStore } from '../../stores/editor';
import SliderControl from '../common/SliderControl.vue';
import type { FilterState } from '../../types';

const editorStore = useEditorStore();
const { filters } = toRefs(editorStore);

defineEmits<{
  rotate: [];
  flipX: [];
  flipY: [];
  changeTag: [];
}>();

function reset(key: keyof FilterState) {
  editorStore.resetFilter(key);
}
</script>

<style scoped>
.property-panel {
  width: 320px;
  padding: var(--space-5);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  z-index: 10;
}
.panel-header {
  margin-bottom: 28px;
  border-bottom: 1px solid var(--border-default);
  padding-bottom: var(--space-4);
}
.panel-header h3 { font-size: 18px; font-weight: 700; margin: 0 0 6px; }
.editor-badge {
  font-size: 10px; background: rgba(99,102,241,0.1); color: #818cf8;
  padding: 2px 8px; border-radius: 4px; font-weight: bold;
}
</style>
