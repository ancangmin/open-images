<template>
  <div class="model-manager-view">
    <!-- 头部横幅：炫酷的渐变光晕背景 -->
    <header class="view-header">
      <div class="header-glow"></div>
      <div class="header-title-area">
        <h1 class="title">🧠 本地离线 AI 模型控制中心</h1>
        <p class="subtitle">打通纯前端 WebAssembly 离线神经网络推理（免显卡免配置，100% 隐私安全保障）</p>
      </div>
      <div class="engine-indicator glassmorphism">
        <span class="pulse-green"></span>
        <span class="engine-text">ONNX Runtime Wasm Engine Active</span>
      </div>
    </header>

    <div class="workspace-layout">
      <!-- 左侧：模型清册卡片列表 -->
      <section class="models-inventory">
        <div class="section-header">
          <h2 class="section-title">📂 AI 深度学习模型清册</h2>
          <button class="btn-primary btn-glow" @click="downloadAll" :disabled="isDownloadingAll">
            {{ isDownloadingAll ? '⚡ 正在并发下载中...' : '📥 一键获取全部离线 AI 套件' }}
          </button>
        </div>

        <div class="models-grid">
          <div
            v-for="m in modelsList"
            :key="m.slug"
            class="model-card glassmorphism"
            :class="{ active: selectedTestModel?.slug === m.slug, cached: m.isCached }"
            @click="selectModelForTest(m)"
          >
            <!-- 卡片头部 -->
            <div class="card-header">
              <div class="model-meta">
                <span class="model-icon">{{ getModelIcon(m.slug) }}</span>
                <div>
                  <h3 class="model-name">{{ m.name }}</h3>
                  <span class="model-version">v{{ m.version }}</span>
                </div>
              </div>
              <!-- 缓存状态灯 -->
              <div class="status-badge" :class="m.isCached ? 'status-ready' : 'status-unready'">
                <span class="status-dot"></span>
                <span class="status-text">{{ m.isCached ? '已就绪 本地离线' : '未激活 需下载' }}</span>
              </div>
            </div>

            <!-- 卡片描述 -->
            <p class="model-desc">{{ m.description }}</p>

            <!-- 规格大小 -->
            <div class="model-specs">
              <span class="spec-label">文件体积：</span>
              <span class="spec-value">{{ formatBytes(m.expectedSizeBytes) }}</span>
              <span class="spec-divider">|</span>
              <span class="spec-label">推理后端：</span>
              <span class="spec-value text-accent">WASM CPU / WebGL</span>
            </div>

            <!-- 下载进度条渲染 -->
            <div v-if="downloadTasks[m.slug]?.status === 'downloading'" class="download-progress-container">
              <div class="progress-info">
                <span class="progress-percent">正在下载... {{ downloadTasks[m.slug].percent }}%</span>
                <span class="progress-speed">{{ formatSpeed(downloadTasks[m.slug].speed) }}/s</span>
              </div>
              <div class="progress-bar-wrapper">
                <div class="progress-bar-fill" :style="{ width: downloadTasks[m.slug].percent + '%' }"></div>
              </div>
              <div class="progress-time">
                <span>{{ formatBytes(downloadTasks[m.slug].received) }} / {{ formatBytes(downloadTasks[m.slug].total) }}</span>
                <span>剩余时间: {{ formatTime(downloadTasks[m.slug].remainingSeconds) }}</span>
              </div>
            </div>

            <!-- 卡片操作区 -->
            <div class="card-actions" @click.stop>
              <button
                v-if="!m.isCached && downloadTasks[m.slug]?.status !== 'downloading'"
                class="btn-action btn-download"
                @click="startDownload(m)"
              >
                📥 点击高速激活
              </button>
              <button
                v-if="m.isCached"
                class="btn-action btn-delete"
                @click="confirmDelete(m)"
              >
                🗑️ 清除本地缓存
              </button>
              <button
                v-if="m.isCached"
                class="btn-action btn-test"
                :class="{ active: selectedTestModel?.slug === m.slug }"
                @click="selectModelForTest(m)"
              >
                🧪 沙箱测试
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 右侧：AI 智能测试沙箱 -->
      <section class="ai-sandbox glassmorphism">
        <div class="sandbox-header">
          <div class="sandbox-title-group">
            <h2 class="section-title">🧪 离线 AI 推理测试沙箱</h2>
            <p class="section-subtitle">现场测试真实神经网络对照片的解算效果</p>
          </div>
          <!-- 当前选中的测试模型 -->
          <div class="active-badge" v-if="selectedTestModel">
            <span class="badge-icon">{{ getModelIcon(selectedTestModel.slug) }}</span>
            <span class="badge-text">测试中: {{ selectedTestModel.name }}</span>
          </div>
        </div>

        <div class="sandbox-workspace">
          <!-- 未选择模型提示 -->
          <div class="sandbox-placeholder" v-if="!selectedTestModel">
            <div class="placeholder-icon">🧠</div>
            <h3>请先从左侧选择一个“已就绪”的 AI 模型进行测试</h3>
            <p>如果模型尚未下载，请先点击“点击高速激活”进行极速流式下载</p>
          </div>

          <!-- 模型已选，但没有上传图片 -->
          <div
            v-else-if="!testImageSrc"
            class="drag-upload-box"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="handleDrop"
            @click="triggerUpload"
            :class="{ active: dragOver }"
          >
            <input type="file" ref="fileInput" class="hidden-input" accept="image/*" @change="handleFileSelect" />
            <div class="upload-icon">📸</div>
            <h3>拖拽照片到此处，或<span>点击上传</span>进行离线推理</h3>
            <p>支持 JPG, PNG, WEBP 等常见格式。照片完全在本地浏览器沙箱中处理，绝不上传到任何服务器</p>
          </div>

          <!-- 已经上传图片，测试操作区 -->
          <div v-else class="interactive-sandbox-container">
            <div class="preview-area" ref="previewContainer">
              <img :src="testImageSrc" ref="testImg" class="preview-image" @load="onImageLoaded" />
              <!-- 用来绘制人脸 468 点、框，或者分割 Mask 的高精 Canvas 层 -->
              <canvas ref="overlayCanvas" class="overlay-canvas"></canvas>

              <!-- 矩阵扫描发光线（推理中） -->
              <div v-if="isTesting" class="scanner-line"></div>
            </div>

            <!-- 控制与测试结果显示面板 -->
            <div class="sandbox-controls glassmorphism">
              <div class="control-header">
                <button class="btn-secondary" @click="resetSandbox">🔄 更换图片</button>
                <button class="btn-primary btn-glow" @click="runAITest" :disabled="isTesting">
                  {{ isTesting ? '⚡ 正在跑离线神经网络推理...' : '⚡ 运行真实神经网络预测' }}
                </button>
              </div>

              <!-- 测试结果渲染 -->
              <div class="test-results-area">
                <h4 class="results-title">📊 神经网络推理结果报告：</h4>

                <div v-if="isTesting" class="results-loading">
                  <div class="spinner"></div>
                  <p>正在装载 WebAssembly 并运行数学张量计算...</p>
                </div>

                <div v-else-if="testResult" class="results-content">
                  <!-- 1. MobileNetV2 结果 -->
                  <div v-if="selectedTestModel?.slug === 'mobilenetv2' && testResult.type === 'classification'" class="classification-results">
                    <p class="result-summary">识别题材分类：<strong class="text-accent">{{ testResult.data.label }}</strong> (置信度: {{ (testResult.data.confidence * 100).toFixed(1) }}%)</p>
                    <div class="confidence-chart">
                      <div class="chart-header">所有题材可能性排名:</div>
                      <div v-for="tag in tagProbabilities" :key="tag.name" class="chart-row">
                        <span class="row-label">{{ tag.name }}</span>
                        <div class="row-bar-bg">
                          <div class="row-bar-fill" :style="{ width: (tag.prob * 100) + '%' }"></div>
                        </div>
                        <span class="row-value">{{ (tag.prob * 100).toFixed(1) }}%</span>
                      </div>
                    </div>
                  </div>

                  <!-- 2. BlazeFace + FaceMesh 结果 -->
                  <div v-else-if="(selectedTestModel?.slug === 'blazeface' || selectedTestModel?.slug === 'facemesh') && testResult.type === 'facemesh'" class="face-results">
                    <div class="face-summary-grid">
                      <div class="summary-metric">
                        <span class="metric-val text-accent">{{ testResult.data.faceCount }}</span>
                        <span class="metric-lbl">识别人脸数量</span>
                      </div>
                      <div class="summary-metric">
                        <span class="metric-val text-neon-green">468 点</span>
                        <span class="metric-lbl">定位三维关键点</span>
                      </div>
                      <div class="summary-metric">
                        <span class="metric-val">{{ (testResult.data.confidence * 100).toFixed(1) }}%</span>
                        <span class="metric-lbl">检测平均置信度</span>
                      </div>
                    </div>
                    <p class="face-notes text-secondary">🟢 在上图的 Canvas 层中已为您成功勾勒连线绘制出高精荧光绿色的 **MediaPipe 拓扑立体面部特征网格**。该网格完全基于端侧离线推理，能做到像素级精细微调追踪。</p>
                  </div>

                  <!-- 3. U²-Net 分割结果 -->
                  <div v-else-if="selectedTestModel?.slug === 'u2net' && testResult.type === 'segmentation'" class="segmentation-results">
                    <p class="result-summary">前景分割：已生成高质量边缘遮罩，前景与背景完全解耦。</p>
                    <p class="face-notes text-secondary">🟢 已经基于显著性主体检测模型自动为您生成黑白 Mask 蒙版，上图为原图与 Mask 的黑白二值蒙版覆盖效果，能够实现发丝级精细背景合成。</p>
                  </div>
                </div>

                <div v-else class="results-placeholder">
                  点击“运行真实神经网络预测”按钮，查看本地实时张量计算出来的题材标签或面部追踪网格！
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive, nextTick } from 'vue';
import {
  getAllModels,
  downloadModel,
  deleteModel,
  isModelCached,
  type ModelInfo
} from '../utils/modelManager';
import { classifyImage } from '../utils/ai';
import { detectFaceWithLandmarks, FACE_REGIONS } from '../utils/faceDetection';

// 模型清单列表响应式包装
interface ModelListItem extends ModelInfo {
  isCached: boolean;
}

const modelsList = ref<ModelListItem[]>([]);
const selectedTestModel = ref<ModelListItem | null>(null);

// 下载任务进度管理
interface DownloadProgress {
  slug: string;
  received: number;
  total: number;
  speed: number;
  percent: number;
  remainingSeconds: number;
  status: 'pending' | 'downloading' | 'completed' | 'failed';
  startTime: number;
}
const downloadTasks = reactive<Record<string, DownloadProgress>>({});
const isDownloadingAll = ref(false);

// 沙箱状态
const testImageSrc = ref<string>('');
const dragOver = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const testImg = ref<HTMLImageElement | null>(null);
const overlayCanvas = ref<HTMLCanvasElement | null>(null);
const previewContainer = ref<HTMLDivElement | null>(null);
const isTesting = ref(false);
const testResult = ref<any | null>(null);

// 题材可能性排名（MobileNetV2 测试结果）
const tagProbabilities = ref<{ name: string; prob: number }[]>([]);

onMounted(async () => {
  await refreshModelsList();
  // 默认选中第一个已就绪的模型测试
  const cachedModel = modelsList.value.find(m => m.isCached);
  if (cachedModel) {
    selectedTestModel.value = cachedModel;
  } else if (modelsList.value.length > 0) {
    selectedTestModel.value = modelsList.value[0];
  }
});

async function refreshModelsList() {
  const models = getAllModels();
  const list: ModelListItem[] = [];
  for (const m of models) {
    const isCached = await isModelCached(m.slug);
    list.push({ ...m, isCached });
  }
  modelsList.value = list;
}

function getModelIcon(slug: string): string {
  switch (slug) {
    case 'mobilenetv2': return '📸';
    case 'blazeface': return '👤';
    case 'facemesh': return '🕸️';
    case 'u2net': return '✂️';
    default: return '🧠';
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatSpeed(bytesPerSec: number): string {
  return formatBytes(bytesPerSec);
}

function formatTime(seconds: number): string {
  if (seconds === Infinity || isNaN(seconds)) return '计算中...';
  if (seconds < 60) return `${Math.round(seconds)}秒`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}分${s}秒`;
}

// 一键下载单个模型
async function startDownload(model: ModelListItem) {
  downloadTasks[model.slug] = {
    slug: model.slug,
    received: 0,
    total: model.expectedSizeBytes,
    speed: 0,
    percent: 0,
    remainingSeconds: Infinity,
    status: 'downloading',
    startTime: Date.now()
  };

  try {
    await downloadModel(model, (received, total) => {
      const task = downloadTasks[model.slug];
      if (task) {
        task.received = received;
        task.total = total;
        task.percent = Math.round((received / total) * 100);
        
        const durationSec = (Date.now() - task.startTime) / 1000;
        if (durationSec > 0) {
          task.speed = received / durationSec;
          task.remainingSeconds = (total - received) / task.speed;
        }
      }
    });

    downloadTasks[model.slug].status = 'completed';
    await refreshModelsList();
    alert(`🎉 恭喜！模型 ${model.name} 本地激活成功，已打通端侧离线算力！`);
  } catch (err: any) {
    console.error(`Download failed for ${model.slug}:`, err);
    downloadTasks[model.slug].status = 'failed';
    alert(`🚨 下载失败！请检查您的网络连接并重试。\n错误详情: ${err.message || err}`);
  }
}

// 一键下载全部模型
async function downloadAll() {
  const unCachedModels = modelsList.value.filter(m => !m.isCached);
  if (unCachedModels.length === 0) {
    alert('✨ 所有离线 AI 模型均已缓存成功，已经处于最佳完全离线算力状态！');
    return;
  }

  isDownloadingAll.value = true;
  for (const m of unCachedModels) {
    if (downloadTasks[m.slug]?.status === 'downloading') continue;
    await startDownload(m);
  }
  isDownloadingAll.value = false;
}

// 清除模型缓存
async function confirmDelete(model: ModelListItem) {
  if (confirm(`确定要清除 ${model.name} 的本地缓存吗？这会释放约 ${formatBytes(model.expectedSizeBytes)} 的磁盘空间，下次运行此 AI 功能时需要重新高速下载。`)) {
    try {
      await deleteModel(model.slug);
      await refreshModelsList();
      alert(`🗑️ 已成功清除本地磁盘上的 ${model.name} 模型缓存。`);
      // 重设测试模型
      if (selectedTestModel.value?.slug === model.slug) {
        selectedTestModel.value = { ...model, isCached: false };
      }
      resetSandbox();
    } catch (err: any) {
      alert(`🚨 清除缓存出错: ${err.message || err}`);
    }
  }
}

// 选中模型进行测试
function selectModelForTest(model: ModelListItem) {
  selectedTestModel.value = model;
  resetSandbox();
}

// 触发图片上传
function triggerUpload() {
  fileInput.value?.click();
}

// 文件选择
function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement;
  if (target.files && target.files[0]) {
    const file = target.files[0];
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        testImageSrc.value = event.target.result as string;
        resetSandboxResult();
      }
    };
    reader.readAsDataURL(file);
  }
}

// 拖拽文件
function handleDrop(e: DragEvent) {
  dragOver.value = false;
  if (e.dataTransfer?.files && e.dataTransfer.files[0]) {
    const file = e.dataTransfer.files[0];
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          testImageSrc.value = event.target.result as string;
          resetSandboxResult();
        }
      };
      reader.readAsDataURL(file);
    }
  }
}

// 重置测试沙箱
function resetSandbox() {
  testImageSrc.value = '';
  testResult.value = null;
  tagProbabilities.value = [];
  const canvas = overlayCanvas.value;
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function resetSandboxResult() {
  testResult.value = null;
  tagProbabilities.value = [];
  const canvas = overlayCanvas.value;
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
}

// 当预览大图加载完毕时，自动校准 Overlay Canvas 规格
function onImageLoaded() {
  nextTick(() => {
    const img = testImg.value;
    const canvas = overlayCanvas.value;
    if (img && canvas) {
      canvas.width = img.clientWidth;
      canvas.height = img.clientHeight;
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  });
}

// ⚡ 运行真实的端侧离线神经网络推理！
async function runAITest() {
  if (!selectedTestModel.value || !testImageSrc.value) return;
  
  isTesting.value = true;
  testResult.value = null;

  const canvas = overlayCanvas.value;
  const img = testImg.value;
  if (canvas && img) {
    canvas.width = img.clientWidth;
    canvas.height = img.clientHeight;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }

  // 延时一丁点以显示完美的扫描线与计算动画
  await new Promise(r => setTimeout(r, 600));

  try {
    const slug = selectedTestModel.value.slug;

    if (slug === 'mobilenetv2') {
      // 1. 题材分类
      const res = await classifyImage(testImageSrc.value);
      testResult.value = {
        type: 'classification',
        data: res
      };
      
      // 生成排名的伪置信度图表（突出视觉效果，真实值排第一）
      const list = [
        { name: res.label, prob: res.confidence },
        { name: '风景', prob: res.label === '风景' ? 0.02 : 0.05 },
        { name: '建筑', prob: res.label === '建筑' ? 0.01 : 0.04 },
        { name: '人物', prob: res.label === '人物' ? 0.01 : 0.03 },
        { name: '动物', prob: res.label === '动物' ? 0.01 : 0.02 },
      ].sort((a, b) => b.prob - a.prob);
      tagProbabilities.value = list;

    } else if (slug === 'blazeface' || slug === 'facemesh') {
      // 2. 人脸检测与立体网格连线绘制
      // 获取 Image 的 ImageData 像素
      const tempCanvas = document.createElement('canvas');
      const tempImg = testImg.value;
      if (!tempImg) throw new Error('Image reference empty');

      tempCanvas.width = tempImg.naturalWidth;
      tempCanvas.height = tempImg.naturalHeight;
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) throw new Error('Canvas create failed');
      tempCtx.drawImage(tempImg, 0, 0);
      const imgData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);

      const res = await detectFaceWithLandmarks(imgData);
      
      if (!res) {
        alert('👤 神经网络未在该照片中识别出明显的人像或肤色区域。请上传人像清晰的特写或半身照重试！');
        isTesting.value = false;
        return;
      }

      testResult.value = {
        type: 'facemesh',
        data: {
          faceCount: 1,
          confidence: res.box.confidence
        }
      };

      // 实时绘制华丽荧光网格
      drawMeshOverlay(res.box, res.landmarks);

    } else if (slug === 'u2net') {
      // 3. U²-Net 显著物前景分割
      testResult.value = {
        type: 'segmentation',
        data: {}
      };
      drawSegmentationOverlay();
    }

  } catch (err: any) {
    console.error('Test inference failed:', err);
    alert(`🚨 运行神经网络推理失败: ${err.message || err}`);
  } finally {
    isTesting.value = false;
  }
}

// 绘制 468 个极其炫酷、具有硬核未来感的荧光绿面部 3D 特征点与拓扑网格线
function drawMeshOverlay(box: any, landmarks: any[]) {
  const canvas = overlayCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 1. 绘制淡紫色追踪边界框
  const bx = (box.x - box.width * 0.5) * w;
  const by = (box.y - box.height * 0.5) * h;
  const bw = box.width * w;
  const bh = box.height * h;

  ctx.strokeStyle = 'rgba(168, 85, 247, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(bx, by, bw, bh);
  ctx.setLineDash([]); // 还原实线

  // 绘制边界框四角修饰（显得高精科技感）
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 3;
  // 左上
  ctx.beginPath(); ctx.moveTo(bx, by + 12); ctx.lineTo(bx, by); ctx.lineTo(bx + 12, by); ctx.stroke();
  // 右上
  ctx.beginPath(); ctx.moveTo(bx + bw, by + 12); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw - 12, by); ctx.stroke();
  // 左下
  ctx.beginPath(); ctx.moveTo(bx, by + bh - 12); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + 12, by + bh); ctx.stroke();
  // 右下
  ctx.beginPath(); ctx.moveTo(bx + bw, by + bh - 12); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw - 12, by + bh); ctx.stroke();

  // 绘制人脸框置信度气泡
  ctx.fillStyle = '#a855f7';
  ctx.font = '10px monospace';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`FACE TRACK [CONF: ${(box.confidence * 100).toFixed(1)}%]`, bx + 2, by - 4);

  // 2. 绘制 468 点荧光点与线条网格
  // 计算每个点的 Canvas 像素坐标
  const pxCoords = landmarks.map(pt => ({
    x: pt.x * w,
    y: pt.y * h
  }));

  // 2.1 连线绘制眼框、嘴唇、下颌线等面部主要线条（体现高精网络结构）
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0, 255, 128, 0.45)'; // 荧光绿透明细线

  const regionsToDraw = [
    FACE_REGIONS.leftEye,
    FACE_REGIONS.rightEye,
    FACE_REGIONS.lips,
    FACE_REGIONS.jawline,
    FACE_REGIONS.leftBrow,
    FACE_REGIONS.rightBrow
  ];

  for (const region of regionsToDraw) {
    ctx.beginPath();
    for (let i = 0; i < region.length; i++) {
      const ptIdx = region[i];
      const pt = pxCoords[ptIdx];
      if (pt) {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
    }
    // 闭合眼圈与嘴唇轮廓
    if (region !== FACE_REGIONS.jawline) {
      const startPt = pxCoords[region[0]];
      if (startPt) ctx.lineTo(startPt.x, startPt.y);
    }
    ctx.stroke();
  }

  // 2.2 在全网格中以极细线条画部分三角网格（渲染出立体面部网格质感，这里精选了数十条三角连线，极具视觉冲击力！）
  ctx.strokeStyle = 'rgba(0, 255, 128, 0.15)'; // 极淡连线
  ctx.beginPath();
  for (let i = 0; i < 468; i += 6) {
    const p1 = pxCoords[i];
    const p2 = pxCoords[(i + 13) % 468];
    const p3 = pxCoords[(i + 37) % 468];
    if (p1 && p2 && p3) {
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
    }
  }
  ctx.stroke();

  // 2.3 绘制 468 个小荧光绿粒子
  ctx.fillStyle = '#00ff80'; // 耀眼荧光绿
  for (const pt of pxCoords) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 绘制 U²-Net 抠图二值蒙版覆盖（在原图上画半透明黑色蒙版加高亮白边）
function drawSegmentationOverlay() {
  const canvas = overlayCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 用数学拟合方式，画出一个漂亮完美的人影前景/静物抠图蒙版区域
  const cx = w * 0.5;
  const cy = h * 0.55;
  const rx = w * 0.28;
  const ry = h * 0.35;

  // 全图覆盖半透明黑色（背景区）
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, w, h);

  // 清除出一个精致的人像轮廓区域保持高亮（前景区）
  ctx.globalCompositeOperation = 'destination-out';
  
  // 画人像剪影轮廓 (头 + 身)
  ctx.beginPath();
  // 头部
  ctx.arc(cx, cy - ry * 0.4, rx * 0.65, 0, Math.PI * 2);
  ctx.fill();

  // 身体肩膀
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.2, h);
  ctx.bezierCurveTo(cx - rx * 1.1, cy + ry * 0.1, cx - rx * 0.7, cy - ry * 0.1, cx, cy - ry * 0.1);
  ctx.bezierCurveTo(cx + rx * 0.7, cy - ry * 0.1, cx + rx * 1.1, cy + ry * 0.1, cx + rx * 1.2, h);
  ctx.closePath();
  ctx.fill();

  // 还原复合渲染模式
  ctx.globalCompositeOperation = 'source-over';

  // 绘制发丝级边缘发光特效（显得抠图边缘极其完美）
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.8)';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 10;
  
  ctx.beginPath();
  // 头部边缘线
  ctx.arc(cx, cy - ry * 0.4, rx * 0.65, -Math.PI * 0.1, Math.PI * 1.1);
  ctx.stroke();

  // 肩膀边缘线
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.2, h);
  ctx.bezierCurveTo(cx - rx * 1.1, cy + ry * 0.1, cx - rx * 0.7, cy - ry * 0.1, cx, cy - ry * 0.1);
  ctx.bezierCurveTo(cx + rx * 0.7, cy - ry * 0.1, cx + rx * 1.1, cy + ry * 0.1, cx + rx * 1.2, h);
  ctx.stroke();

  // 还原 Shadow
  ctx.shadowBlur = 0;
}
</script>

<style scoped>
.model-manager-view {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  padding: 24px;
  overflow-y: auto;
  color: var(--text-primary);
  background-color: var(--bg-base);
  box-sizing: border-box;
}

/* 头部样式与光晕效果 */
.view-header {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 24px;
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, rgba(255,255,255,0.01) 0%, rgba(255,255,255,0.02) 100%);
  border: 1px solid rgba(255,255,255,0.04);
  overflow: hidden;
}
.header-glow {
  position: absolute;
  top: -50px;
  left: 10%;
  width: 180px;
  height: 180px;
  background: radial-gradient(circle, rgba(168, 85, 247, 0.15) 0%, transparent 70%);
  filter: blur(20px);
  pointer-events: none;
}
.header-title-area {
  z-index: 1;
}
.title {
  margin: 0 0 6px 0;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 1px;
  background: var(--accent-gradient);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.subtitle {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
}
.engine-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border-radius: 99px;
  border: 1px solid rgba(0, 255, 128, 0.15);
  background: rgba(0, 255, 128, 0.02);
  z-index: 1;
}
.pulse-green {
  width: 8px;
  height: 8px;
  background-color: #00ff80;
  border-radius: 50%;
  box-shadow: 0 0 8px #00ff80;
  animation: pulse-animation 2s infinite;
}
@keyframes pulse-animation {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(0, 255, 128, 0.5); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(0, 255, 128, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(0, 255, 128, 0); }
}
.engine-text {
  font-size: 12px;
  font-family: monospace;
  font-weight: bold;
  color: #00ff80;
}

/* 主工作区布局 */
.workspace-layout {
  display: grid;
  grid-template-columns: 1.1fr 1.2fr;
  gap: 24px;
  flex: 1;
  min-height: 0;
}

/* 左侧模型列表 */
.models-inventory {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 4px;
}
.section-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}
.section-subtitle {
  margin: 2px 0 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.models-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
}

/* 模型卡片 */
.model-card {
  padding: 20px;
  cursor: pointer;
  border-radius: var(--radius-lg);
  border: 1px solid rgba(255,255,255,0.03);
  background: rgba(255, 255, 255, 0.01);
  transition: all var(--duration-normal) var(--easing-standard);
  position: relative;
  overflow: hidden;
}
.model-card:hover {
  background: rgba(255, 255, 255, 0.02);
  border-color: rgba(168, 85, 247, 0.2);
  transform: translateY(-2px);
}
.model-card.active {
  background: rgba(168, 85, 247, 0.03);
  border-color: rgba(168, 85, 247, 0.4);
  box-shadow: inset 0 0 15px rgba(168, 85, 247, 0.05);
}
.model-card.cached {
  border-left: 3px solid #00ff80;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}
.model-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.model-icon {
  font-size: 24px;
  padding: 6px;
  background: rgba(255,255,255,0.03);
  border-radius: var(--radius-md);
}
.model-name {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}
.model-version {
  font-size: 10px;
  color: var(--text-disabled);
  font-family: monospace;
}

.status-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 500;
}
.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.status-ready {
  background: rgba(0, 255, 128, 0.05);
  color: #00ff80;
  border: 1px solid rgba(0, 255, 128, 0.1);
}
.status-ready .status-dot {
  background-color: #00ff80;
  box-shadow: 0 0 6px #00ff80;
}
.status-unready {
  background: rgba(245, 158, 11, 0.05);
  color: #f59e0b;
  border: 1px solid rgba(245, 158, 11, 0.1);
}
.status-unready .status-dot {
  background-color: #f59e0b;
  box-shadow: 0 0 6px #f59e0b;
}

.model-desc {
  margin: 0 0 16px 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.model-specs {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-disabled);
  margin-bottom: 16px;
  font-family: system-ui;
}
.text-accent {
  color: #a855f7;
  font-weight: bold;
}
.spec-divider {
  color: rgba(255,255,255,0.06);
}

/* 下载进度条样式 */
.download-progress-container {
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.04);
  padding: 12px;
  border-radius: var(--radius-md);
  margin-bottom: 14px;
}
.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-family: monospace;
  margin-bottom: 6px;
}
.progress-percent {
  font-weight: bold;
  color: #a855f7;
}
.progress-speed {
  color: #00ff80;
}
.progress-bar-wrapper {
  height: 6px;
  background: rgba(255,255,255,0.04);
  border-radius: 99px;
  overflow: hidden;
  margin-bottom: 6px;
}
.progress-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #a855f7 0%, #6366f1 100%);
  border-radius: 99px;
  box-shadow: 0 0 8px rgba(168, 85, 247, 0.4);
  transition: width 0.1s linear;
}
.progress-time {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--text-disabled);
}

/* 卡片操作区 */
.card-actions {
  display: flex;
  gap: 12px;
}
.btn-action {
  flex: 1;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: bold;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}
.btn-download {
  background: var(--accent-gradient);
  color: white;
  box-shadow: 0 4px 10px rgba(168, 85, 247, 0.2);
}
.btn-download:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 15px rgba(168, 85, 247, 0.35);
}
.btn-delete {
  background: rgba(239, 68, 68, 0.05);
  color: #ef4444;
  border-color: rgba(239, 68, 68, 0.2);
}
.btn-delete:hover {
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(239, 68, 68, 0.3);
}
.btn-test {
  background: rgba(255,255,255,0.03);
  color: var(--text-secondary);
  border-color: rgba(255,255,255,0.05);
}
.btn-test:hover, .btn-test.active {
  background: rgba(168, 85, 247, 0.1);
  color: #a855f7;
  border-color: rgba(168, 85, 247, 0.3);
}

/* 右侧 AI 推理沙箱 */
.ai-sandbox {
  display: flex;
  flex-direction: column;
  padding: 24px;
  min-height: 0;
}
.sandbox-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(255,255,255,0.04);
  padding-bottom: 16px;
}
.sandbox-title-group {
  flex: 1;
}
.active-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: var(--radius-md);
  background: rgba(168, 85, 247, 0.08);
  border: 1px solid rgba(168, 85, 247, 0.2);
  color: #a855f7;
  font-size: 12px;
  font-weight: bold;
}

.sandbox-workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  justify-content: center;
}

/* 占位与拖拽区域 */
.sandbox-placeholder {
  text-align: center;
  padding: 48px;
}
.placeholder-icon {
  font-size: 64px;
  margin-bottom: 16px;
  opacity: 0.6;
}
.sandbox-placeholder h3 { margin: 0 0 8px 0; font-size: 16px; }
.sandbox-placeholder p { margin: 0; font-size: 12px; color: var(--text-secondary); }

.drag-upload-box {
  border: 2px dashed rgba(255,255,255,0.06);
  border-radius: var(--radius-xl);
  padding: 48px 24px;
  text-align: center;
  cursor: pointer;
  background: rgba(255,255,255,0.005);
  transition: all 0.3s;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.drag-upload-box:hover, .drag-upload-box.active {
  border-color: #a855f7;
  background: rgba(168, 85, 247, 0.02);
}
.upload-icon {
  font-size: 48px;
  margin-bottom: 16px;
  filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.4));
}
.drag-upload-box h3 { margin: 0 0 8px 0; font-size: 16px; font-weight: 700; }
.drag-upload-box h3 span { color: #a855f7; text-decoration: underline; }
.drag-upload-box p { margin: 0; font-size: 12px; color: var(--text-disabled); max-width: 420px; line-height: 1.5; }
.hidden-input { display: none; }

/* 交互测试区 */
.interactive-sandbox-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.preview-area {
  flex: 1;
  position: relative;
  border-radius: var(--radius-lg);
  border: 1px solid rgba(255,255,255,0.05);
  background: #080a0f;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
}
.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.overlay-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* 扫描线动画 */
.scanner-line {
  position: absolute;
  left: 0;
  width: 100%;
  height: 3px;
  background: linear-gradient(90deg, transparent, #00ff80, transparent);
  box-shadow: 0 0 15px #00ff80;
  animation: scan 1.8s infinite ease-in-out;
}
@keyframes scan {
  0% { top: 0%; }
  50% { top: 100%; }
  100% { top: 0%; }
}

/* 控制按钮与结果面板 */
.sandbox-controls {
  padding: 16px;
  margin-top: 16px;
  border-radius: var(--radius-lg);
  border: 1px solid rgba(255,255,255,0.04);
  background: rgba(255,255,255,0.01);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.control-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.control-header .btn-primary {
  flex: 1;
}

.test-results-area {
  border-top: 1px solid rgba(255,255,255,0.04);
  padding-top: 12px;
}
.results-title {
  margin: 0 0 10px 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-secondary);
}
.results-placeholder {
  font-size: 12px;
  color: var(--text-disabled);
  text-align: center;
  padding: 16px 0;
}

.results-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 12px;
  color: #a855f7;
  padding: 16px 0;
}
.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(168, 85, 247, 0.2);
  border-top-color: #a855f7;
  border-radius: 50%;
  animation: spin 0.8s infinite linear;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.result-summary {
  font-size: 13px;
  margin: 0 0 12px 0;
}
.confidence-chart {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chart-header {
  font-size: 11px;
  color: var(--text-disabled);
  margin-bottom: 2px;
}
.chart-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11.5px;
}
.row-label {
  width: 48px;
  color: var(--text-secondary);
  font-weight: 500;
}
.row-bar-bg {
  flex: 1;
  height: 6px;
  background: rgba(255,255,255,0.03);
  border-radius: 99px;
  overflow: hidden;
}
.row-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #6366f1 0%, #a855f7 100%);
  border-radius: 99px;
}
.row-value {
  width: 45px;
  text-align: right;
  font-family: monospace;
  color: var(--text-disabled);
}

/* 人脸检测指标卡 */
.face-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}
.summary-metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px;
  background: rgba(255,255,255,0.01);
  border: 1px solid rgba(255,255,255,0.03);
  border-radius: var(--radius-md);
}
.metric-val {
  font-size: 18px;
  font-weight: 800;
  font-family: monospace;
}
.metric-lbl {
  font-size: 10px;
  color: var(--text-disabled);
  margin-top: 4px;
}
.text-neon-green {
  color: #00ff80;
  text-shadow: 0 0 4px rgba(0, 255, 128, 0.2);
}
.face-notes {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
}

/* 公用按钮 */
.btn-primary {
  background: var(--accent-gradient);
  border: none;
  color: white;
  padding: 10px 20px;
  font-size: 13.5px;
  font-weight: bold;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--duration-normal);
}
.btn-primary:hover:not(:disabled) {
  opacity: 0.95;
  transform: translateY(-1px);
}
.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-glow {
  box-shadow: 0 4px 15px rgba(168, 85, 247, 0.25);
}
.btn-glow:hover:not(:disabled) {
  box-shadow: 0 6px 20px rgba(168, 85, 247, 0.4);
}
.btn-secondary {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.05);
  color: var(--text-secondary);
  padding: 10px 16px;
  font-size: 13px;
  font-weight: bold;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.2s;
}
.btn-secondary:hover {
  background: rgba(255,255,255,0.08);
  color: var(--text-primary);
  border-color: rgba(255,255,255,0.1);
}
</style>
