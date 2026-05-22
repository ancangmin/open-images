// ============================================
// 智绘 (ZhiHui) — 防抖/节流工具
// ============================================

/**
 * 防抖：在连续调用中仅最后一次生效
 * 适用于滑块拖拽、搜索输入等高频事件
 */
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delayMs: number = 120
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, delayMs);
  };
}

/**
 * 节流：在指定间隔内最多执行一次
 * 适用于滚动、resize 等持续高频事件
 */
export function throttle<T extends (...args: any[]) => void>(
  fn: T,
  intervalMs: number = 100
): (...args: Parameters<T>) => void {
  let lastTime = 0;
  return (...args: Parameters<T>) => {
    const now = Date.now();
    if (now - lastTime >= intervalMs) {
      lastTime = now;
      fn(...args);
    }
  };
}
