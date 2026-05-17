Component({
  properties: {
    items: { type: Array, value: [] },
    activeId: { type: String, value: '' },
    color: { type: String, value: '#333' },
    activeColor: { type: String, value: '#3a7bd5' },
    background: { type: String, value: '#fff' },
  },

  methods: {
    onItemTap(e) {
      const { id } = e.currentTarget.dataset
      this.triggerEvent('select', { id })
    },
  },
})
