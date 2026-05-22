<template>
  <header class="topbar glassmorphism">
    <div class="topbar-info">
      <h2>{{ title }}</h2>
    </div>
    <div class="actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<style scoped>
.topbar {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--space-6);
  flex-shrink: 0;
  background: rgba(10, 10, 12, 0.8);
  border-bottom: 1px solid var(--border-default);
  z-index: 5;
}
.topbar h2 {
  font-size: 15px; font-weight: 600; color: var(--text-primary);
  margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.actions { display: flex; gap: var(--space-3); }
</style>
