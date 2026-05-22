<template>
  <div class="empty-state">
    <div class="empty-state-card glassmorphism">
      <div class="empty-icon">{{ icon }}</div>
      <h3>{{ title }}</h3>
      <p>{{ description }}</p>
      <button class="btn btn-primary" @click="$emit('action')">{{ actionLabel }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  icon?: string;
  title?: string;
  description?: string;
  actionLabel?: string;
}>(), {
  icon: '📁',
  title: '开启您的智能相册之旅',
  description: '智绘支持本地 SQLite 数据持久化与 ONNX 离线 AI 图像分类',
  actionLabel: '导入本地文件夹',
});

defineEmits<{ action: [] }>();
</script>

<style scoped>
.empty-state {
  flex: 1; display: flex; align-items: center; justify-content: center; padding: 40px;
}
.empty-state-card {
  width: 480px; padding: 48px; border-radius: var(--radius-xl);
  text-align: center; background: rgba(20, 20, 25, 0.4);
}
.empty-icon { font-size: 64px; margin-bottom: 24px; filter: drop-shadow(0 0 15px rgba(99, 102, 241, 0.3)); }
.empty-state-card h3 { font-size: 20px; margin: 0 0 12px; }
.empty-state-card p {
  color: var(--text-secondary); font-size: 14px; line-height: 1.6; margin-bottom: 32px;
}
</style>
