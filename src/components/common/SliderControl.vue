<template>
  <div class="control-group">
    <div class="label-row">
      <label>{{ label }}</label>
      <span
        class="param-value"
        @dblclick="$emit('reset')"
        :title="`双击归零 / 重置`"
      >{{ displayValue }}</span>
    </div>
    <input
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      @input="$emit('update:modelValue', Number(($event.target as HTMLInputElement).value))"
      @change="$emit('change', Number(($event.target as HTMLInputElement).value))"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  label: string;
  modelValue: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}>();

defineEmits<{
  'update:modelValue': [value: number];
  reset: [];
  change: [value: number];
}>();

const displayValue = computed(() => {
  const v = props.modelValue;
  const s = props.suffix || '';
  return `${v > 0 ? '+' : ''}${v}${s}`;
});
</script>
