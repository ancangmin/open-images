<template>
  <Teleport to="body">
    <div class="modal-overlay" v-if="visible" @click.self="$emit('close')">
      <div class="modal-card glassmorphism" :style="{ maxWidth: maxWidth }">
        <div class="modal-header" v-if="title">
          <h3>{{ title }}</h3>
          <button class="btn-icon" @click="$emit('close')" title="关闭">✕</button>
        </div>
        <div class="modal-body">
          <slot />
        </div>
        <div class="modal-footer" v-if="$slots.footer">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
defineProps<{
  visible: boolean;
  title?: string;
  maxWidth?: string;
}>();

defineEmits<{ close: [] }>();
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: hsla(220, 20%, 6%, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 150ms var(--easing-standard);
}

.modal-card {
  background: var(--bg-surface);
  border-radius: var(--radius-xl);
  padding: var(--space-5);
  min-width: 320px;
  animation: scaleIn 200ms var(--easing-standard);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-4);
}

.modal-header h3 {
  margin: 0;
  font-size: 16px;
}

.modal-footer {
  margin-top: var(--space-4);
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
