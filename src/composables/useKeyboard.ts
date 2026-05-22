// ============================================
// 智绘 — 快捷键绑定
// ============================================

import { onMounted, onUnmounted } from 'vue';

export interface KeyBinding {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  handler: () => void;
  description?: string;
}

export function useKeyboard(bindings: KeyBinding[]) {
  function handleKeydown(e: KeyboardEvent) {
    // 跳过输入框内的键盘事件
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    for (const b of bindings) {
      const ctrlMatch = !!b.ctrl === (e.ctrlKey || e.metaKey);
      const shiftMatch = !!b.shift === e.shiftKey;
      const altMatch = !!b.alt === e.altKey;
      if (e.key.toLowerCase() === b.key.toLowerCase() && ctrlMatch && shiftMatch && altMatch) {
        e.preventDefault();
        b.handler();
        return;
      }
    }
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown));
  onUnmounted(() => window.removeEventListener('keydown', handleKeydown));
}
