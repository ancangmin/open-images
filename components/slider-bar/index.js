Component({
  properties: {
    min: { type: Number, value: 0 },
    max: { type: Number, value: 100 },
    value: { type: Number, value: 50 },
    step: { type: Number, value: 1 },
    label: { type: String, value: '' },
    showValue: { type: Boolean, value: true },
    unit: { type: String, value: '' },
  },

  methods: {
    onSliderChange(e) {
      this.triggerEvent('change', { value: e.detail.value })
    },
  },
})
