// ============================================
// 智绘 — 快捷键完整映射表
// ============================================

export interface ShortcutDef {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  description: string;
  category: '全局' | '编辑' | '画廊' | '视图';
}

/** 完整快捷键定义表 */
export const SHORTCUT_MAP: ShortcutDef[] = [
  // ── 全局 ──
  { key: 'g', ctrl: true, description: '切换到画廊', category: '全局' },
  { key: 'e', ctrl: true, description: '切换到编辑器', category: '全局' },
  { key: 'h', ctrl: true, description: '切换直方图显示', category: '全局' },

  // ── 编辑 ──
  { key: 'z', ctrl: true, description: '撤销 (Undo)', category: '编辑' },
  { key: 'z', ctrl: true, shift: true, description: '重做 (Redo)', category: '编辑' },
  { key: 'r', ctrl: true, description: '重置全部滤镜', category: '编辑' },
  { key: 's', ctrl: true, description: '保存当前编辑到相册', category: '编辑' },
  { key: 'ArrowUp', alt: true, description: '亮度 +1', category: '编辑' },
  { key: 'ArrowDown', alt: true, description: '亮度 -1', category: '编辑' },
  { key: 'ArrowRight', alt: true, shift: true, description: '对比度 +1', category: '编辑' },
  { key: 'ArrowLeft', alt: true, shift: true, description: '对比度 -1', category: '编辑' },
  { key: 'r', alt: true, description: '旋转 90°', category: '编辑' },
  { key: 'h', alt: true, description: '水平翻转', category: '编辑' },
  { key: 'v', alt: true, description: '垂直翻转', category: '编辑' },
  { key: '0', ctrl: true, description: '缩放至适合窗口', category: '编辑' },

  // ── 画廊 ──
  { key: 'a', ctrl: true, description: '全选当前筛选照片', category: '画廊' },
  { key: 'a', ctrl: true, shift: true, description: '取消全选', category: '画廊' },
  { key: 'Delete', description: '移除选中照片（画廊模式）', category: '画廊' },
  { key: 'i', ctrl: true, description: '导入文件夹', category: '画廊' },

  // ── 视图 ──
  { key: 'f', ctrl: true, description: '切换全屏', category: '视图' },
  { key: '=', ctrl: true, description: '放大', category: '视图' },
  { key: '-', ctrl: true, description: '缩小', category: '视图' },
];

/** 按类别分组获取快捷键 */
export function getShortcutsByCategory(): Record<string, ShortcutDef[]> {
  const groups: Record<string, ShortcutDef[]> = { '全局': [], '编辑': [], '画廊': [], '视图': [] };
  for (const s of SHORTCUT_MAP) {
    groups[s.category]?.push(s);
  }
  return groups;
}

/** 格式化快捷键为显示文本 */
export function formatShortcut(s: ShortcutDef): string {
  const parts: string[] = [];
  if (s.ctrl) parts.push('Ctrl');
  if (s.alt) parts.push('Alt');
  if (s.shift) parts.push('Shift');
  parts.push(s.key.length === 1 ? s.key.toUpperCase() : s.key);
  return parts.join(' + ');
}
