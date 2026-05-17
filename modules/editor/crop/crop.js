/**
 * 裁剪旋转模块
 * 提供裁剪比例定义、区域计算、旋转翻转尺寸计算。
 */

const CROP_RATIOS = [
  { id: 'free', label: '自由', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
]

function getCropRatios() {
  return CROP_RATIOS
}

function getRatio(id) {
  const item = CROP_RATIOS.find(r => r.id === id)
  return item ? item.ratio : null
}

function calcCropRegion(imageSize, cropRect, ratioId) {
  const ratio = getRatio(ratioId)
  let { x, y, width, height } = cropRect
  if (ratio) {
    const currentRatio = width / height
    if (currentRatio > ratio) {
      width = height * ratio
    } else {
      height = width / ratio
    }
  }
  return {
    x: Math.round(x * imageSize.width),
    y: Math.round(y * imageSize.height),
    width: Math.round(width * imageSize.width),
    height: Math.round(height * imageSize.height),
  }
}

function getRotatedSize(width, height, degrees) {
  switch (degrees) {
    case 90:
    case 270:
      return { width: height, height: width }
    default:
      return { width, height }
  }
}

function fitToBounds(imgW, imgH, maxW, maxH) {
  const ratio = Math.min(maxW / imgW, maxH / imgH, 1)
  return {
    width: Math.round(imgW * ratio),
    height: Math.round(imgH * ratio),
  }
}

module.exports = { CROP_RATIOS, getCropRatios, getRatio, calcCropRegion, getRotatedSize, fitToBounds }
