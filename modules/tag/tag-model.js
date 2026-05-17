/**
 * 标签数据模型
 *
 * 标签用于照片分类、筛选和批量操作。
 * 支持预设标签和自定义标签，每个标签有名称、颜色、图标。
 */

const TagModel = {
  /** 预设标签列表 */
  PRESET_TAGS: [
    { name: '精选', color: '#ff9500', icon: '⭐' },
    { name: '废片', color: '#ff3b30', icon: '🗑️' },
    { name: '待修', color: '#ffcc00', icon: '✏️' },
    { name: '已修', color: '#34c759', icon: '✅' },
    { name: 'RAW', color: '#007aff', icon: '📷' },
    { name: '人像', color: '#ff2d55', icon: '👤' },
    { name: '风景', color: '#5ac8fa', icon: '🏞️' },
    { name: '美食', color: '#ff9500', icon: '🍜' },
    { name: '夜景', color: '#5856d6', icon: '🌙' },
    { name: '街拍', color: '#8e8e93', icon: '🏙️' },
  ],

  /** 调色板（自定义标签颜色选择） */
  COLOR_PALETTE: [
    '#ff3b30', '#ff9500', '#ffcc00', '#34c759',
    '#5ac8fa', '#007aff', '#5856d6', '#ff2d55',
    '#8e8e93', '#af52de', '#00c7be', '#ff6482',
  ],

  /**
   * 创建标签对象
   * @param {string} name - 标签名称
   * @param {string} [color] - 标签颜色
   * @param {string} [icon] - 标签图标
   * @returns {object}
   */
  create(name, color, icon) {
    return {
      id: 'tag_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6),
      name,
      color: color || '#8e8e93',
      icon: icon || '🏷️',
      isPreset: false,
      createTime: Date.now(),
    }
  },

  /** 预设标签工厂 */
  createPreset(preset) {
    return {
      id: 'tag_preset_' + preset.name,
      name: preset.name,
      color: preset.color,
      icon: preset.icon,
      isPreset: true,
      createTime: 0,
    }
  },

  /** 验证标签名 */
  isValidName(name) {
    return typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 20
  },
}

module.exports = TagModel
