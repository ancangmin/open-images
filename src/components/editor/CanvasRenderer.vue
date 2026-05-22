<template>
  <div class="canvas-container">
    <canvas ref="canvasRef" v-show="editorStore.currentImage"></canvas>
    <div class="empty-editor" v-if="!editorStore.currentImage">
      <p>请先从左侧相册或下方快速通道选择一张图片</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { useEditorStore } from '../../stores/editor';
import { storeToRefs } from 'pinia';
import {
  VERTEX_SHADER_BASIC,
  VERTEX_SHADER_TPS,
  FRAGMENT_SHADER,
  createProgram,
  updateCurveTexture,
  calculateTransformMatrix
} from '../../utils/webglHelper';
import { solveTPSDeformation } from '../../utils/tpsSolver';
import { interpolateMonotoneCubicSpline } from '../../utils/spline';
import { detectFaceWithLandmarks, type FaceLandmark } from '../../utils/faceDetection';
import type { ReshapeParams } from '../../composables/useFaceReshape';

const editorStore = useEditorStore();
const { filters, transform, hsl, curves, reshape } = storeToRefs(editorStore);

const canvasRef = ref<HTMLCanvasElement | null>(null);
let gl: WebGL2RenderingContext | null = null;

// WebGL 缓存对象
let basicProgram: WebGLProgram | null = null;
let tpsProgram: WebGLProgram | null = null;

let imageTexture: WebGLTexture | null = null;
let curveTexture: WebGLTexture | null = null;

// 缓冲区
let quadVAO: WebGLVertexArrayObject | null = null;
let gridVAO: WebGLVertexArrayObject | null = null;
let gridIndexCount = 0;

// 图片源与关键点状态缓存
let originalImage: HTMLImageElement | HTMLCanvasElement | null = null;
let currentImageData: ImageData | null = null;
let cachedLandmarks: FaceLandmark[] | null = null;
const faceDetected = ref(false);
const isImageLoaded = ref(false);

/** 载入图片并初始化人脸检测 */
async function loadImage(src: string) {
  isImageLoaded.value = false;
  originalImage = null;
  currentImageData = null;
  cachedLandmarks = null;
  faceDetected.value = false;
  
  const img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onload = async () => {
    originalImage = img;
    isImageLoaded.value = true;
    currentImageData = null;
    cachedLandmarks = null;
    faceDetected.value = false;

    // 在后台仅执行一次的高性能人脸检测
    await nextTick();
    detectFace();
  };
  img.src = src;
}

/** 执行人脸检测并缓存关键点 */
async function detectFace() {
  if (!originalImage) return;
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = originalImage.width;
  tempCanvas.height = originalImage.height;
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) return;
  
  // 临时把图片画出来以读取 ImageData 运行 ONNX
  if (originalImage instanceof HTMLImageElement) {
    tempCtx.drawImage(originalImage, 0, 0);
  } else {
    tempCtx.drawImage(originalImage, 0, 0);
  }
  
  const imgData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
  const result = await detectFaceWithLandmarks(imgData);
  if (result) {
    cachedLandmarks = result.landmarks;
    faceDetected.value = true;
  }
  
  // 检测完毕或失败后，立刻进行第一次 WebGL 渲染
  render();
}

/** 供外部（美白磨皮等 CPU 计算）更新图像源并重绘的接口 */
function updateImageSource(source: ImageData) {
  currentImageData = source;
  // 更新 WebGL 纹理源并重画
  render();
}

/** 接收外部应用面部重塑的接口 */
function applyReshape(params: ReshapeParams) {
  Object.assign(reshape.value, params);
  editorStore.pushHistory('面部重塑', 'ai');
  render();
}

/** 初始化 WebGL2 上下文与着色器缓冲区 */
function initWebGL() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  
  gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) {
    console.error('WebGL 2 不可用');
    return;
  }

  // 摆正 WebGL 纹理 Y 轴：解决大图渲染 180 度上下颠倒 Bug
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  // 1. 创建 Program
  try {
    basicProgram = createProgram(gl, VERTEX_SHADER_BASIC, FRAGMENT_SHADER);
    tpsProgram = createProgram(gl, VERTEX_SHADER_TPS, FRAGMENT_SHADER);
  } catch (err) {
    console.error('着色器程序创建失败:', err);
    return;
  }

  // 2. 创建 quadVAO (用于 basicProgram)
  quadVAO = gl.createVertexArray();
  gl.bindVertexArray(quadVAO);
  
  const quadVertices = new Float32Array([
    // position(x, y), texCoord(u, v)
    0.0, 0.0,  0.0, 0.0,
    1.0, 0.0,  1.0, 0.0,
    0.0, 1.0,  0.0, 1.0,
    1.0, 1.0,  1.0, 1.0,
  ]);
  
  const quadVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadVBO);
  gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);
  
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);

  // 3. 创建 gridVAO (用于 32x32 TPS 细分网格)
  gridVAO = gl.createVertexArray();
  gl.bindVertexArray(gridVAO);

  const GRID_SIZE = 32;
  const gridPositions: number[] = [];
  const gridIndices: number[] = [];

  for (let y = 0; y <= GRID_SIZE; y++) {
    const yVal = y / GRID_SIZE;
    for (let x = 0; x <= GRID_SIZE; x++) {
      const xVal = x / GRID_SIZE;
      // a_position (x, y), a_texCoord (u, v)
      gridPositions.push(xVal, yVal, xVal, yVal);
    }
  }

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const p0 = y * (GRID_SIZE + 1) + x;
      const p1 = p0 + 1;
      const p2 = (y + 1) * (GRID_SIZE + 1) + x;
      const p3 = p2 + 1;
      
      gridIndices.push(p0, p1, p2);
      gridIndices.push(p1, p3, p2);
    }
  }
  gridIndexCount = gridIndices.length;

  const gridVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gridVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gridPositions), gl.STATIC_DRAW);

  const gridIBO = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gridIBO);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(gridIndices), gl.STATIC_DRAW);

  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);

  // 4. 初始化纹理
  imageTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, imageTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  curveTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, curveTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  gl.bindVertexArray(null);
}

/** WebGL 像素渲染主函数 */
function render() {
  const canvas = canvasRef.value;
  if (!canvas || !originalImage) return;

  if (!gl) {
    initWebGL();
  }
  const gl2 = gl!;

  // 1. 根据裁剪和旋转变换计算画布输出尺寸
  let imgW = originalImage instanceof HTMLImageElement ? originalImage.width : originalImage.width;
  let imgH = originalImage instanceof HTMLImageElement ? originalImage.height : originalImage.height;
  
  const crop = transform.value.crop;
  if (crop) {
    imgW = imgW * crop.width;
    imgH = imgH * crop.height;
  }

  let outW = imgW, outH = imgH;
  
  if (transform.value.rotate % 180 !== 0) {
    outW = imgH;
    outH = imgW;
  }

  const maxW = canvas.parentElement?.clientWidth || 800;
  const maxH = canvas.parentElement?.clientHeight || 600;
  const ratio = Math.min(maxW / outW, maxH / outH);
  
  if (ratio < 1) {
    outW *= ratio;
    outH *= ratio;
  }

  canvas.width = Math.round(outW);
  canvas.height = Math.round(outH);

  gl2.viewport(0, 0, canvas.width, canvas.height);
  gl2.clearColor(0, 0, 0, 0);
  gl2.clear(gl2.COLOR_BUFFER_BIT);

  // 2. 判断是否启用 TPS 人脸重塑
  const rp = reshape.value;
  const tpsActive = cachedLandmarks && (
    rp.slimFace > 0 || rp.bigEyes > 0 || rp.narrowNose > 0 ||
    rp.mouthAdjust !== 0 || rp.chinAdjust !== 0 || rp.foreheadAdjust !== 0
  );

  const activeProg = tpsActive ? tpsProgram! : basicProgram!;
  gl2.useProgram(activeProg);

  // 2.5 传递裁剪 Uniforms
  const cropOffset = crop ? [crop.x, crop.y] : [0.0, 0.0];
  const cropScale = crop ? [crop.width, crop.height] : [1.0, 1.0];
  gl2.uniform2f(gl2.getUniformLocation(activeProg, 'u_cropOffset'), cropOffset[0], cropOffset[1]);
  gl2.uniform2f(gl2.getUniformLocation(activeProg, 'u_cropScale'), cropScale[0], cropScale[1]);

  // 3. 激活并绑定图像主纹理
  gl2.activeTexture(gl2.TEXTURE0);
  gl2.bindTexture(gl2.TEXTURE_2D, imageTexture);
  
  if (currentImageData) {
    // 使用经 CPU 磨皮美颜的最新 imageData
    gl2.texImage2D(
      gl2.TEXTURE_2D,
      0,
      gl2.RGBA,
      gl2.RGBA,
      gl2.UNSIGNED_BYTE,
      currentImageData
    );
  } else {
    // 使用原始加载的图片
    gl2.texImage2D(
      gl2.TEXTURE_2D,
      0,
      gl2.RGBA,
      gl2.RGBA,
      gl2.UNSIGNED_BYTE,
      originalImage
    );
  }
  gl2.uniform1i(gl2.getUniformLocation(activeProg, 'u_image'), 0);

  // 4. 激活并绑定曲线纹理
  const useCurve = curves.value && (
    curves.value.rgb.length > 2 ||
    curves.value.red.length > 2 ||
    curves.value.green.length > 2 ||
    curves.value.blue.length > 2
  );
  
  if (useCurve) {
    const rData = interpolateMonotoneCubicSpline(curves.value.red);
    const gData = interpolateMonotoneCubicSpline(curves.value.green);
    const bData = interpolateMonotoneCubicSpline(curves.value.blue);
    const rgbData = interpolateMonotoneCubicSpline(curves.value.rgb);

    gl2.activeTexture(gl2.TEXTURE1);
    updateCurveTexture(gl2, curveTexture!, rData, gData, bData, rgbData);
    gl2.uniform1i(gl2.getUniformLocation(activeProg, 'u_curveTex'), 1);
  }
  gl2.uniform1i(gl2.getUniformLocation(activeProg, 'u_useCurve'), useCurve ? 1 : 0);

  // 5. 极速传递基础 16 滤镜 Uniforms
  const f = filters.value;
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_brightness'), (f.brightness ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_contrast'), (f.contrast ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_saturation'), (f.saturation ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_sepia'), (f.sepia ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_exposure'), (f.exposure ?? 0) / 50); // -2.0 ~ 2.0
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_temperature'), (f.temperature ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_tint'), (f.tint ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_highlights'), (f.highlights ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_shadows'), (f.shadows ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_whites'), (f.whites ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_blacks'), (f.blacks ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_clarity'), (f.clarity ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_sharpness'), (f.sharpness ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_vignette'), (f.vignette ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_grain'), (f.grain ?? 0) / 100);
  gl2.uniform1f(gl2.getUniformLocation(activeProg, 'u_dehaze'), (f.dehaze ?? 0) / 100);

  // 6. 传递 HSL 8色 Uniforms 数组
  const hslParams = new Float32Array(8 * 3);
  const hueChannels = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'] as const;
  
  hueChannels.forEach((ch, idx) => {
    const val = hsl.value[ch];
    if (val) {
      hslParams[idx * 3] = val.hue;        // 色相偏移
      hslParams[idx * 3 + 1] = val.saturation; // 饱和度偏移
      hslParams[idx * 3 + 2] = val.lightness;  // 明度偏移
    }
  });
  gl2.uniform3fv(gl2.getUniformLocation(activeProg, 'u_hslParams'), hslParams);

  // 7. 传递几何翻转旋转变换矩阵
  const mat = calculateTransformMatrix(
    transform.value.rotate,
    transform.value.flipX,
    transform.value.flipY
  );
  gl2.uniformMatrix3fv(gl2.getUniformLocation(activeProg, 'u_transform'), false, mat);

  // 8. 如果使用 TPS，求解并传递 TPS 变形参数
  if (tpsActive) {
    const tpsData = solveTPSDeformation(
      cachedLandmarks!,
      rp.slimFace,
      rp.bigEyes,
      rp.narrowNose,
      rp.mouthAdjust,
      rp.chinAdjust,
      rp.foreheadAdjust
    );

    if (tpsData) {
      gl2.uniform2fv(gl2.getUniformLocation(activeProg, 'u_ctrlPoints'), tpsData.ctrlPoints);
      gl2.uniform2fv(gl2.getUniformLocation(activeProg, 'u_tpsWeights'), tpsData.tpsWeights);
      gl2.uniform3fv(gl2.getUniformLocation(activeProg, 'u_affineX'), tpsData.affineParamA);
      gl2.uniform3fv(gl2.getUniformLocation(activeProg, 'u_affineY'), tpsData.affineParamB);
      gl2.uniform1i(gl2.getUniformLocation(activeProg, 'u_numCtrlPoints'), tpsData.numCtrlPoints);
    }
  }

  // 9. 绑定对应 VAO 并绘制
  if (tpsActive) {
    gl2.bindVertexArray(gridVAO);
    gl2.drawElements(gl2.TRIANGLES, gridIndexCount, gl2.UNSIGNED_SHORT, 0);
  } else {
    gl2.bindVertexArray(quadVAO);
    gl2.drawArrays(gl2.TRIANGLE_STRIP, 0, 4);
  }

  gl2.bindVertexArray(null);

  // 10. 触发直方图异步数据节流提取
  scheduleReadPixels();
}

let lastReadTime = 0;
let readTimeoutId: ReturnType<typeof setTimeout> | null = null;

function scheduleReadPixels() {
  const now = performance.now();
  if (now - lastReadTime >= 100) {
    doReadPixels();
    lastReadTime = now;
  } else {
    if (readTimeoutId) clearTimeout(readTimeoutId);
    readTimeoutId = setTimeout(() => {
      doReadPixels();
      lastReadTime = performance.now();
    }, 100);
  }
}

function doReadPixels() {
  if (!gl || !canvasRef.value) return;
  const width = canvasRef.value.width;
  const height = canvasRef.value.height;
  
  if (width <= 0 || height <= 0) return;

  try {
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const imgData = new ImageData(new Uint8ClampedArray(pixels.buffer), width, height);
    editorStore.canvasImageData = imgData;
  } catch (err) {
    console.error('Failed to read pixels for histogram:', err);
  }
}

/** 导出当前 WebGL 画布内容 */
function exportCanvas(): string {
  return canvasRef.value?.toDataURL('image/png', 1.0) || '';
}

// 深度监听 store 中的图像调节状态并实时重绘
watch(
  [
    () => filters.value,
    () => transform.value,
    () => hsl.value,
    () => curves.value,
    () => reshape.value
  ],
  () => render(),
  { deep: true }
);

const handleResize = () => render();
onMounted(() => {
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  // 显式释放 GPU 资源，防内存泄漏
  if (gl) {
    if (quadVAO) gl.deleteVertexArray(quadVAO);
    if (gridVAO) gl.deleteVertexArray(gridVAO);
    if (imageTexture) gl.deleteTexture(imageTexture);
    if (curveTexture) gl.deleteTexture(curveTexture);
    if (basicProgram) gl.deleteProgram(basicProgram);
    if (tpsProgram) gl.deleteProgram(tpsProgram);
  }
});

defineExpose({
  loadImage,
  render,
  exportCanvas,
  updateImageSource,
  applyReshape,
  canvasRef,
  faceDetected
});
</script>

<style scoped>
.canvas-container {
  flex: 1; width: 100%; height: 100%; display: flex;
  justify-content: center; align-items: center; overflow: hidden;
}
canvas {
  box-shadow: 0 20px 50px rgba(0,0,0,0.7); border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.04);
}
.empty-editor { color: var(--text-disabled); font-size: 14px; }
</style>
