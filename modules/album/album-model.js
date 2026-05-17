const AlbumModel = {
  create(name) {
    return {
      id: 'album_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8),
      name: name || '未命名相册',
      coverId: null,
      photoCount: 0,
      createTime: Date.now(),
      sortOrder: 0,
    }
  },

  validateName(name) {
    if (!name || name.trim().length === 0) return '相册名称不能为空'
    if (name.length > 20) return '相册名称不能超过20个字符'
    return null
  },
}

module.exports = AlbumModel
