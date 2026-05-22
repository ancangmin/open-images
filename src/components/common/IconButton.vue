<template>
  <button
    class="btn-icon"
    :class="{ active }"
    :title="tooltip"
    @click="$emit('click')"
  >
    <span>{{ icon }}</span>
  </button>
</template>

<script setup lang="ts">
defineProps<{
  icon: string;
  tooltip?: string;
  active?: boolean;
}>();

defineEmits<{ click: [] }>();
</script>
