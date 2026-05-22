<template>
  <Teleport to="body">
    <div class="toast-container" v-if="toasts.length > 0">
      <TransitionGroup name="toast">
        <div
          v-for="t in toasts"
          :key="t.id"
          :class="['toast', t.type]"
        >
          <span class="toast-icon">
            {{ t.type === 'success' ? '✓' : t.type === 'error' ? '✗' : t.type === 'warning' ? '⚠' : 'ℹ' }}
          </span>
          <span>{{ t.message }}</span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { ToastMessage, ToastType } from '../../types';

const toasts = ref<ToastMessage[]>([]);
let nextId = 0;

function show(message: string, type: ToastType = 'info', duration: number = 3000) {
  const id = nextId++;
  toasts.value.push({ id, type, message });
  setTimeout(() => {
    toasts.value = toasts.value.filter(t => t.id !== id);
  }, duration);
}

// 暴露给外部使用
defineExpose({ show });
</script>

<style scoped>
.toast-container {
  position: fixed;
  top: var(--space-5);
  right: var(--space-5);
  z-index: 10000;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  pointer-events: none;
}

.toast {
  pointer-events: auto;
  padding: 12px 20px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  color: var(--text-primary);
  font-size: 13px;
  box-shadow: var(--elevation-2);
  backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 220px;
}

.toast.success { border-color: var(--color-success); }
.toast.warning { border-color: var(--color-warning); }
.toast.error   { border-color: var(--color-error); }
.toast.info    { border-color: var(--color-info); }

.toast-enter-active { transition: all 200ms var(--easing-standard); }
.toast-leave-active { transition: all 150ms var(--easing-standard); }
.toast-enter-from { opacity: 0; transform: translateX(32px); }
.toast-leave-to   { opacity: 0; transform: translateX(-16px); }
</style>
