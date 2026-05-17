/**
 * 滤镜像素内核函数
 *
 * 每个函数接收 imageData（{ data: Uint8ClampedArray, width, height }）
 * 和可选的参数值，返回新的 imageData。
 * 所有函数是纯函数，不修改输入。
 */

function createImageData(width, height) {
  return {
    data: new Uint8ClampedArray(width * height * 4),
    width,
    height,
  }
}

function cloneImageData(src) {
  const dst = createImageData(src.width, src.height)
  dst.data.set(src.data)
  return dst
}

function clamp(val) {
  return Math.max(0, Math.min(255, Math.round(val)))
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h, s, l = (max + min) / 2
  if (max === min) {
    h = s = 0
  } else {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  return [h * 360, s, l]
}

function hslToRgb(h, s, l) {
  h /= 360
  let r, g, b
  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)]
}

function getPixel(data, x, y, w) {
  const i = (y * w + x) * 4
  return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] }
}

function setPixel(data, x, y, w, r, g, b, a) {
  const i = (y * w + x) * 4
  data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a !== undefined ? a : 255
}

// =================== 调色内核 ===================

function brightness(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = value
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(d[i] + v)
    d[i + 1] = clamp(d[i + 1] + v)
    d[i + 2] = clamp(d[i + 2] + v)
  }
  return out
}

function contrast(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const factor = (259 * (value + 255)) / (255 * (259 - value))
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(factor * (d[i] - 128) + 128)
    d[i + 1] = clamp(factor * (d[i + 1] - 128) + 128)
    d[i + 2] = clamp(factor * (d[i + 2] - 128) + 128)
  }
  return out
}

function saturation(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const factor = 1 + value / 100
  for (let i = 0; i < d.length; i += 4) {
    const hsl = rgbToHsl(d[i], d[i + 1], d[i + 2])
    hsl[1] = Math.min(1, Math.max(0, hsl[1] * factor))
    const rgb = hslToRgb(hsl[0], hsl[1], hsl[2])
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]
  }
  return out
}

function exposure(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const factor = Math.pow(2, value / 100)
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(d[i] * factor)
    d[i + 1] = clamp(d[i + 1] * factor)
    d[i + 2] = clamp(d[i + 2] * factor)
  }
  return out
}

function temperature(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = value / 100
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(d[i] + d[i] * v * 0.2)
    d[i + 2] = clamp(d[i + 2] - d[i + 2] * v * 0.2)
  }
  return out
}

function tint(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = value / 100
  for (let i = 0; i < d.length; i += 4) {
    d[i + 1] = clamp(d[i + 1] + d[i + 1] * v * 0.15)
    const g = d[i + 1]
    if (value > 0) {
      d[i] = clamp(d[i] - d[i] * v * 0.08)
      d[i + 2] = clamp(d[i + 2] - d[i + 2] * v * 0.08)
    } else {
      d[i] = clamp(d[i] - d[i] * v * 0.05)
      d[i + 2] = clamp(d[i + 2] - d[i + 2] * v * 0.05)
    }
  }
  return out
}

function highlights(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = value / 100
  for (let i = 0; i < d.length; i += 4) {
    const brightness = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    if (brightness > 128) {
      const f = (brightness - 128) / 127
      d[i] = clamp(d[i] + d[i] * v * f * 0.5)
      d[i + 1] = clamp(d[i + 1] + d[i + 1] * v * f * 0.5)
      d[i + 2] = clamp(d[i + 2] + d[i + 2] * v * f * 0.5)
    }
  }
  return out
}

function shadows(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = value / 100
  for (let i = 0; i < d.length; i += 4) {
    const brightness = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    if (brightness < 128) {
      const f = (128 - brightness) / 128
      d[i] = clamp(d[i] + d[i] * v * f * 0.6)
      d[i + 1] = clamp(d[i + 1] + d[i + 1] * v * f * 0.6)
      d[i + 2] = clamp(d[i + 2] + d[i + 2] * v * f * 0.6)
    }
  }
  return out
}

function vibrance(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = value / 100
  for (let i = 0; i < d.length; i += 4) {
    const max = Math.max(d[i], d[i + 1], d[i + 2])
    const min = Math.min(d[i], d[i + 1], d[i + 2])
    const sat = max === 0 ? 0 : (max - min) / max
    const boost = v * (1 - sat) * 0.5
    const avg = (d[i] + d[i + 1] + d[i + 2]) / 3
    d[i] = clamp(d[i] + (d[i] - avg) * boost)
    d[i + 1] = clamp(d[i + 1] + (d[i + 1] - avg) * boost)
    d[i + 2] = clamp(d[i + 2] + (d[i + 2] - avg) * boost)
  }
  return out
}

function sharpen(imageData, value) {
  if (value <= 0) return cloneImageData(imageData)
  const src = imageData
  const out = cloneImageData(src)
  const sd = src.data
  const dd = out.data
  const w = src.width
  const h = src.height
  const strength = value / 50
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0]

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let r = 0, g = 0, b = 0
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * w + (x + kx)) * 4
          const k = kernel[(ky + 1) * 3 + (kx + 1)]
          r += sd[idx] * k
          g += sd[idx + 1] * k
          b += sd[idx + 2] * k
        }
      }
      const i = (y * w + x) * 4
      dd[i] = clamp(sd[i] + (r - sd[i]) * strength)
      dd[i + 1] = clamp(sd[i + 1] + (g - sd[i + 1]) * strength)
      dd[i + 2] = clamp(sd[i + 2] + (b - sd[i + 2]) * strength)
      dd[i + 3] = sd[i + 3]
    }
  }
  return out
}

function blur(imageData, radius) {
  const r = Math.max(1, Math.min(10, Math.round(radius)))
  const size = r * 2 + 1
  const out = cloneImageData(imageData)
  const src = imageData
  const sd = src.data
  const dd = out.data
  const w = src.width
  const h = src.height

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let tr = 0, tg = 0, tb = 0, count = 0
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const cx = x + dx
          const cy = y + dy
          if (cx >= 0 && cx < w && cy >= 0 && cy < h) {
            const i = (cy * w + cx) * 4
            tr += sd[i]; tg += sd[i + 1]; tb += sd[i + 2]
            count++
          }
        }
      }
      const i = (y * w + x) * 4
      dd[i] = Math.round(tr / count)
      dd[i + 1] = Math.round(tg / count)
      dd[i + 2] = Math.round(tb / count)
      dd[i + 3] = sd[i + 3]
    }
  }
  return out
}

// =================== 特效滤镜 ===================

function grayscale(imageData) {
  const out = cloneImageData(imageData)
  const d = out.data
  for (let i = 0; i < d.length; i += 4) {
    const gray = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])
    d[i] = gray; d[i + 1] = gray; d[i + 2] = gray
  }
  return out
}

function sepia(imageData) {
  const out = cloneImageData(imageData)
  const d = out.data
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]
    d[i] = clamp(r * 0.393 + g * 0.769 + b * 0.189)
    d[i + 1] = clamp(r * 0.349 + g * 0.686 + b * 0.168)
    d[i + 2] = clamp(r * 0.272 + g * 0.534 + b * 0.131)
  }
  return out
}

function invert(imageData) {
  const out = cloneImageData(imageData)
  const d = out.data
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 255 - d[i]
    d[i + 1] = 255 - d[i + 1]
    d[i + 2] = 255 - d[i + 2]
  }
  return out
}

function noise(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = Math.min(value, 100)
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() * 2 - 1) * v
    d[i] = clamp(d[i] + n)
    d[i + 1] = clamp(d[i + 1] + n)
    d[i + 2] = clamp(d[i + 2] + n)
  }
  return out
}

function threshold(imageData, value) {
  const t = value !== undefined ? value : 128
  const out = cloneImageData(imageData)
  const d = out.data
  for (let i = 0; i < d.length; i += 4) {
    const bright = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    const val = bright > t ? 255 : 0
    d[i] = val; d[i + 1] = val; d[i + 2] = val
  }
  return out
}

function posterize(imageData, value) {
  const levels = Math.max(2, Math.min(32, Math.round(value || 4)))
  const step = 255 / (levels - 1)
  const out = cloneImageData(imageData)
  const d = out.data
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(Math.round(d[i] / step) * step)
    d[i + 1] = clamp(Math.round(d[i + 1] / step) * step)
    d[i + 2] = clamp(Math.round(d[i + 2] / step) * step)
  }
  return out
}

function vignette(imageData, value) {
  const out = cloneImageData(imageData)
  const d = out.data
  const v = Math.min(value, 100) / 100
  const w = imageData.width
  const h = imageData.height
  const cx = w / 2, cy = h / 2
  const maxDist = Math.sqrt(cx * cx + cy * cy)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / maxDist
      const darken = 1 - v * Math.pow(dist, 2) * 0.6
      const i = (y * w + x) * 4
      d[i] = clamp(d[i] * darken)
      d[i + 1] = clamp(d[i + 1] * darken)
      d[i + 2] = clamp(d[i + 2] * darken)
    }
  }
  return out
}

function mosaic(imageData, blockSize) {
  const bs = Math.max(2, Math.min(20, Math.round(blockSize || 10)))
  const out = cloneImageData(imageData)
  const d = out.data
  const w = imageData.width
  const h = imageData.height

  for (let y = 0; y < h; y += bs) {
    for (let x = 0; x < w; x += bs) {
      const bx = Math.min(x, w - 1)
      const by = Math.min(y, h - 1)
      const pi = (by * w + bx) * 4
      const r = d[pi], g = d[pi + 1], b = d[pi + 2], a = d[pi + 3]
      for (let dy = 0; dy < bs; dy++) {
        for (let dx = 0; dx < bs; dx++) {
          const px = x + dx
          const py = y + dy
          if (px < w && py < h) {
            const i = (py * w + px) * 4
            d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a
          }
        }
      }
    }
  }
  return out
}

function emboss(imageData) {
  const out = cloneImageData(imageData)
  const d = out.data
  const src = imageData.data
  const w = imageData.width
  const h = imageData.height
  const kernel = [-2, -1, 0, -1, 1, 1, 0, 1, 2]

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let r = 0, g = 0, b = 0
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * w + (x + kx)) * 4
          const k = kernel[(ky + 1) * 3 + (kx + 1)]
          r += src[idx] * k
          g += src[idx + 1] * k
          b += src[idx + 2] * k
        }
      }
      const i = (y * w + x) * 4
      d[i] = clamp(r + 128)
      d[i + 1] = clamp(g + 128)
      d[i + 2] = clamp(b + 128)
      d[i + 3] = src[i + 3]
    }
  }
  return out
}

function edgeDetect(imageData) {
  const out = cloneImageData(imageData)
  const d = out.data
  const src = imageData.data
  const w = imageData.width
  const h = imageData.height
  const kx = [-1, 0, 1, -2, 0, 2, -1, 0, 1]
  const ky = [-1, -2, -1, 0, 0, 0, 1, 2, 1]

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let gx = 0, gy = 0
      for (let ky2 = -1; ky2 <= 1; ky2++) {
        for (let kx2 = -1; kx2 <= 1; kx2++) {
          const idx = ((y + ky2) * w + (x + kx2)) * 4
          const gray = 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2]
          const ki = (ky2 + 1) * 3 + (kx2 + 1)
          gx += gray * kx[ki]
          gy += gray * ky[ki]
        }
      }
      const mag = clamp(Math.sqrt(gx * gx + gy * gy))
      const i = (y * w + x) * 4
      d[i] = mag; d[i + 1] = mag; d[i + 2] = mag; d[i + 3] = src[i + 3]
    }
  }
  return out
}

module.exports = {
  brightness,
  contrast,
  saturation,
  exposure,
  temperature,
  tint,
  highlights,
  shadows,
  vibrance,
  sharpen,
  blur,
  grayscale,
  sepia,
  invert,
  noise,
  threshold,
  posterize,
  vignette,
  mosaic,
  emboss,
  edgeDetect,
  createImageData,
  cloneImageData,
}
