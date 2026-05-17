Component({
  properties: {
    src: { type: String, value: '' },
    mode: { type: String, value: 'aspectFill' },
    width: { type: String, value: '100%' },
    height: { type: String, value: 'auto' },
    radius: { type: String, value: '0' },
    lazyLoad: { type: Boolean, value: true },
    showLoading: { type: Boolean, value: true },
    usePreview: { type: Boolean, value: true },
  },

  data: {
    loaded: false,
    error: false,
  },

  methods: {
    onImageLoad() {
      this.setData({ loaded: true, error: false })
    },

    onImageError() {
      this.setData({ loaded: false, error: true })
    },

    onTap() {
      if (this.data.usePreview && this.data.src) {
        this.triggerEvent('preview', { src: this.data.src })
      }
    },
  },
})
