<template>
  <div class="layout">
    <!-- 左侧导航区 (毛玻璃) -->
    <aside class="sidebar glassmorphism">
      <div class="logo">
        <span class="logo-icon">🎨</span>
        <span class="logo-text">智绘</span>
        <span class="logo-badge">AI Studio</span>
      </div>
      
      <ul class="nav">
        <li :class="{ active: view === 'gallery' }" @click="view = 'gallery'">
          <span class="nav-icon">📸</span>
          <span class="nav-label">本地相册</span>
        </li>
        <li :class="{ active: view === 'editor' }" @click="openEditor(selectedImage || (images[0] || null))">
          <span class="nav-icon">✨</span>
          <span class="nav-label">编辑工作台</span>
        </li>
      </ul>
      
      <!-- 配方列表展示区 (卡片化) -->
      <div class="recipes-section">
        <div class="recipes-header">
          <span class="section-title">我的配方预设</span>
          <span class="recipe-count">{{ recipes.length }}</span>
        </div>
        
        <div class="empty-recipes" v-if="recipes.length === 0">
          <p>暂无配方，可在工作台中保存预设</p>
        </div>
        
        <ul class="recipe-list" v-else>
          <li v-for="r in recipes" :key="r.id" @click="applyRecipe(r)">
            <span class="recipe-tag">🎨</span>
            <span class="recipe-name" :title="r.name">{{ r.name }}</span>
            <button class="btn-delete-recipe" @click="deleteRecipe(r.id, $event)" title="删除配方">✕</button>
          </li>
        </ul>
      </div>
    </aside>

    <!-- 中间主内容区 -->
    <main class="main-content">
      <!-- 顶部操作栏 -->
      <header class="topbar glassmorphism">
        <div class="topbar-info">
          <h2>
            {{ view === 'gallery' ? (currentPath ? `📁 ${currentPath}` : '📸 智绘 · 本地智能图片库') : `✨ 工作台 / ${selectedImage?.filename || '未选择图片'}` }}
          </h2>
        </div>
        
        <div class="actions">
          <button v-if="view === 'gallery' && images.length > 0" class="btn-ai" @click="runAITagging" :disabled="isAITagging">
            <span class="btn-icon">{{ isAITagging ? '⚡' : '🧠' }}</span>
            <span>{{ isAITagging ? 'AI 识别中...' : 'AI 智能分类' }}</span>
          </button>
          
          <button v-if="view === 'editor' && selectedImage" class="btn-save-meta" @click="saveImageMetadata">
            💾 保存滤镜到相册
          </button>
          <button v-if="view === 'editor'" class="btn-secondary" @click="saveRecipe">
            💾 新建为配方
          </button>
          <button v-if="view === 'editor'" class="btn-secondary" @click="resetFilters">
            重置
          </button>
          
          <button v-if="view === 'gallery'" class="btn-import" @click="importFolder">
            导入文件夹
          </button>
          <button v-if="view === 'editor' && selectedImage" class="btn-import" @click="exportImage">
            导出图片
          </button>
        </div>
      </header>
      
      <!-- AI 运行跑马灯进度条 -->
      <div class="ai-progress-bar" v-if="isAITagging">
        <div class="ai-progress-inner" :style="{ width: `${(aiProgress.current / aiProgress.total) * 100}%` }"></div>
        <span class="ai-progress-text">正在通过本地 AI 识别相册照片: {{ aiProgress.current }} / {{ aiProgress.total }} </span>
      </div>

      <!-- 画廊视图 -->
      <div class="gallery-view" v-if="view === 'gallery'">
        <!-- 分类筛选 Pill 标签条 -->
        <div class="category-filter-bar" v-if="images.length > 0">
          <button 
            v-for="cat in categories" 
            :key="cat" 
            :class="{ active: activeCategory === cat }"
            @click="activeCategory = cat"
            class="pill-btn"
          >
            {{ cat }}
            <span class="pill-count">{{ getCategoryCount(cat) }}</span>
          </button>
        </div>

        <div class="empty-state" v-if="images.length === 0">
          <div class="empty-state-card glassmorphism">
            <div class="empty-icon">📁</div>
            <h3>开启您的智能相册之旅</h3>
            <p>智绘支持本地 SQLite 数据持久化与 ONNX 离线 AI 图像分类</p>
            <button class="btn-import" @click="importFolder">导入本地文件夹</button>
          </div>
        </div>
        
        <div class="gallery-container" v-else>
          <div class="grid-stats">
            共筛选出 {{ filteredImages.length }} 张照片 
            <span v-if="activeCategory !== '全部'"> (隶属于「{{ activeCategory }}」分类)</span>
          </div>
          
          <div class="photo-grid">
            <div class="photo-item" v-for="img in filteredImages" :key="img.id" @click="openEditor(img)">
              <div class="img-wrapper">
                <img :src="img.src" :alt="img.filename" loading="lazy" />
                <div class="edited-badge" v-if="img.is_edited" title="已进行调色重构">✨</div>
              </div>
              
              <div class="photo-overlay">
                <div class="photo-actions">
                  <button class="btn-card-ai" @click.stop="changeTagManually(img)" title="手动修改或重新分类">🏷️</button>
                  <button class="btn-card-delete" @click.stop="deleteImage(img, $event)" title="移出相册">🗑️</button>
                </div>
                <div class="photo-info">
                  <p class="photo-name">{{ img.filename }}</p>
                  <div class="photo-tags-row">
                    <span class="photo-tag-badge" v-if="img.aiTag">
                      🧠 {{ img.aiTag }} 
                      <span class="conf" v-if="img.confidence && img.confidence < 1">({{ (img.confidence * 100).toFixed(0) }}%)</span>
                    </span>
                    <span class="photo-tag-badge unclassified" v-else>未分类</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 编辑器视图 -->
      <div class="editor-view" v-else>
        <div class="canvas-workspace">
          <div class="canvas-container">
            <canvas ref="canvasRef"></canvas>
            <div class="empty-editor" v-if="!selectedImage">
              <p>请先从左侧相册或下方快速通道选择一张图片</p>
            </div>
          </div>
          
          <!-- 底部快速相册轮播条 -->
          <div class="quick-carousel-bar" v-if="images.length > 0">
            <div 
              class="carousel-item" 
              v-for="img in images" 
              :key="img.id" 
              :class="{ active: selectedImage?.id === img.id }"
              @click="openEditor(img)"
            >
              <img :src="img.src" :alt="img.filename" />
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- 右侧属性面板 (仅在工作台展示) -->
    <aside class="property-panel glassmorphism" v-if="view === 'editor' && selectedImage">
      <div class="panel-header">
        <h3>画面编辑控制台</h3>
        <span class="editor-badge">Canvas + WebFilter</span>
      </div>
      
      <!-- 底片元数据信息卡 -->
      <div class="panel-section">
        <p class="section-title">底片信息</p>
        <div class="metadata-card">
          <div class="meta-row">
            <span class="m-label">文件名</span>
            <span class="m-val" :title="selectedImage.filename">{{ selectedImage.filename }}</span>
          </div>
          <div class="meta-row">
            <span class="m-label">AI 分类</span>
            <span class="m-val highlight" @click="changeTagManually(selectedImage)">
              {{ selectedImage.aiTag || '未分类' }} 🏷️
            </span>
          </div>
          <div class="meta-row">
            <span class="m-label">原图状态</span>
            <span class="m-val">{{ selectedImage.is_edited ? '✨ 已编辑' : '📸 原始底片' }}</span>
          </div>
        </div>
      </div>

      <!-- 画面几何重构 -->
      <div class="panel-section">
        <p class="section-title">画面几何重构</p>
        <div class="btn-grid">
          <button class="action-btn" @click="rotateImage" title="顺时针旋转90度">
            <span class="act-icon">🔄</span> 旋转 90°
          </button>
          <button class="action-btn" @click="flipImageX" title="水平镜像翻转">
            <span class="act-icon">↔️</span> 水平翻转
          </button>
          <button class="action-btn" @click="flipImageY" title="垂直镜像翻转">
            <span class="act-icon">↕️</span> 垂直翻转
          </button>
        </div>
      </div>

      <!-- 基础色彩调色 -->
      <div class="panel-section">
        <div class="section-header">
          <p class="section-title">色彩调色精修</p>
          <span class="tip-reset">双击数值可归零</span>
        </div>
        
        <div class="control-group">
          <div class="label-row">
            <label>亮度 (Brightness)</label>
            <span class="value" @dblclick="resetSingleFilter('brightness')" title="双击归零">{{ filters.brightness }}</span>
          </div>
          <input type="range" min="-100" max="100" v-model="filters.brightness" @input="applyFilters">
        </div>
        
        <div class="control-group">
          <div class="label-row">
            <label>对比度 (Contrast)</label>
            <span class="value" @dblclick="resetSingleFilter('contrast')" title="双击归零">{{ filters.contrast }}</span>
          </div>
          <input type="range" min="-100" max="100" v-model="filters.contrast" @input="applyFilters">
        </div>
        
        <div class="control-group">
          <div class="label-row">
            <label>饱和度 (Saturation)</label>
            <span class="value" @dblclick="resetSingleFilter('saturation')" title="双击归零">{{ filters.saturation }}</span>
          </div>
          <input type="range" min="-100" max="100" v-model="filters.saturation" @input="applyFilters">
        </div>

        <div class="control-group">
          <div class="label-row">
            <label>复古色温 (Sepia)</label>
            <span class="value" @dblclick="resetSingleFilter('sepia')" title="双击归零">{{ filters.sepia }}</span>
          </div>
          <input type="range" min="0" max="100" v-model="filters.sepia" @input="applyFilters">
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue';
import { open } from '@tauri-apps/plugin-dialog';
import { readDir } from '@tauri-apps/plugin-fs';
import { convertFileSrc } from '@tauri-apps/api/core';
import { classifyImage } from './utils/ai';
import { 
  initDB, 
  getPhotosFromDB, 
  savePhotoToDB, 
  deletePhotoFromDB, 
  savePhotoTagToDB, 
  updatePhotoMetadataInDB,
  getRecipesFromDB,
  saveRecipeToDB,
  deleteRecipeFromDB,
  PhotoRecord,
  RecipeRecord
} from './utils/db';

// --- 扩展数据库记录以供前端使用 ---
interface ImageFile extends PhotoRecord {
  src: string;
}

// --- 响应式状态 ---
const view = ref<'gallery' | 'editor'>('gallery');
const currentPath = ref<string>('');
const images = ref<ImageFile[]>([]);
const selectedImage = ref<ImageFile | null>(null);
const recipes = ref<RecipeRecord[]>([]);
const isAITagging = ref(false);
const aiProgress = ref({ current: 0, total: 0 });
const activeCategory = ref<string>('全部');

// 固定可用分类
const categories = ['全部', '风景', '建筑', '人物', '动物', '美食', '室内', '未分类'];

// Canvas 渲染实体
const canvasRef = ref<HTMLCanvasElement | null>(null);
let originalImageObj: HTMLImageElement | null = null;

// --- 滤镜与变换参数 ---
const filters = reactive({
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sepia: 0,
});

const transform = reactive({
  rotate: 0,
  flipX: 1,
  flipY: 1
});

// --- 初始化与加载 ---
onMounted(async () => {
  try {
    await initDB();
    await loadPhotos();
    await loadRecipes();
  } catch (error) {
    console.error("初始化应用失败:", error);
  }
});

const loadPhotos = async () => {
  const photos = await getPhotosFromDB();
  images.value = photos.map(p => ({
    ...p,
    src: convertFileSrc(p.path)
  }));
};

const loadRecipes = async () => {
  recipes.value = await getRecipesFromDB();
};

// --- 计算统计各分类照片数量 ---
const getCategoryCount = (cat: string) => {
  if (cat === '全部') return images.value.length;
  if (cat === '未分类') {
    return images.value.filter(img => !img.aiTag || img.aiTag === '无法识别' || img.aiTag === '未分类').length;
  }
  return images.value.filter(img => img.aiTag === cat).length;
};

// --- 核心计算属性：基于当前选定 Pill 筛选照片 ---
const filteredImages = computed(() => {
  if (activeCategory.value === '全部') {
    return images.value;
  }
  if (activeCategory.value === '未分类') {
    return images.value.filter(img => !img.aiTag || img.aiTag === '无法识别' || img.aiTag === '未分类');
  }
  return images.value.filter(img => img.aiTag === activeCategory.value);
});

// --- 画廊交互：导入文件夹 ---
const importFolder = async () => {
  try {
    const selected = await open({
      directory: true,
      multiple: false,
    });
    
    if (selected === null) return;
    
    const folderPath = Array.isArray(selected) ? selected[0] : selected;
    currentPath.value = folderPath;
    
    const entries = await readDir(folderPath);
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    
    let addedCount = 0;
    for (const entry of entries) {
      if (entry.isFile && validExtensions.some(ext => entry.name?.toLowerCase().endsWith(ext))) {
        const fullPath = `${folderPath}\\${entry.name}`;
        await savePhotoToDB(fullPath, entry.name || 'unknown');
        addedCount++;
      }
    }
    
    console.log(`导入成功，共检测并向 SQLite 写入了 ${addedCount} 张本地照片`);
    await loadPhotos();
  } catch (error) {
    console.error('导入失败:', error);
  }
};

// --- 从数据库和界面移出照片 ---
const deleteImage = async (img: ImageFile, event: Event) => {
  event.stopPropagation();
  if (confirm(`确定要从智绘相册中移除 "${img.filename}" 吗？\n(这不会删除您的磁盘原图)`)) {
    try {
      await deletePhotoFromDB(img.id);
      if (selectedImage.value?.id === img.id) {
        selectedImage.value = null;
        originalImageObj = null;
      }
      await loadPhotos();
    } catch (e) {
      console.error("移出照片失败:", e);
    }
  }
};

// --- 本地 AI 分类流程 (带置信度与进度条) ---
const runAITagging = async () => {
  const unclassified = images.value.filter(img => !img.aiTag || img.aiTag === '无法识别');
  if (unclassified.length === 0) {
    alert("✨ 当前列表中的所有照片都已完成 AI 智能分类！");
    return;
  }
  
  isAITagging.value = true;
  aiProgress.value.total = unclassified.length;
  aiProgress.value.current = 0;
  
  for (const img of unclassified) {
    try {
      const result = await classifyImage(img.src);
      // 写入 tags 数据库
      await savePhotoTagToDB(img.id, result.label, result.confidence);
      img.aiTag = result.label;
      img.confidence = result.confidence;
    } catch (e) {
      console.error(`AI 识别失败 [${img.filename}]:`, e);
      await savePhotoTagToDB(img.id, '无法识别', 0);
      img.aiTag = '无法识别';
    }
    aiProgress.value.current++;
  }
  
  isAITagging.value = false;
  await loadPhotos(); // 刷新同步
};

// --- 手动修正或打标签 ---
const changeTagManually = async (img: ImageFile) => {
  const newTag = prompt(
    `手动编辑照片「${img.filename}」的分类标签：\n(可选分类: 风景、建筑、人物、动物、美食、室内、未分类)`,
    img.aiTag || ''
  );
  if (newTag !== null) {
    const cleanTag = newTag.trim() || '未分类';
    await savePhotoTagToDB(img.id, cleanTag, 1.0); // 人工置信度为 1.0
    await loadPhotos();
    
    // 如果修改的是当前选中照片，需要同步更新
    if (selectedImage.value?.id === img.id) {
      selectedImage.value.aiTag = cleanTag;
      selectedImage.value.confidence = 1.0;
    }
  }
};

// --- 打开工作台 (智能回显) ---
const openEditor = (img: ImageFile | null) => {
  view.value = 'editor';
  if (img) {
    selectedImage.value = img;
    
    // 如果有保存过的编辑参数，智能回显
    if (img.is_edited && img.metadata_json) {
      try {
        const meta = JSON.parse(img.metadata_json);
        Object.assign(filters, meta.filters || { brightness: 0, contrast: 0, saturation: 0, sepia: 0 });
        Object.assign(transform, meta.transform || { rotate: 0, flipX: 1, flipY: 1 });
      } catch (e) {
        console.error("恢复保存滤镜失败，将使用默认值", e);
        resetFilters();
      }
    } else {
      resetFilters();
    }
    
    loadImageToCanvas();
  }
};

// --- 加载图片进 Canvas ---
const loadImageToCanvas = () => {
  if (!selectedImage.value) return;
  
  const img = new Image();
  img.crossOrigin = "Anonymous";
  img.onload = () => {
    originalImageObj = img;
    applyFilters();
  };
  img.src = selectedImage.value.src;
};

// --- 画面几何重构 ---
const rotateImage = () => {
  transform.rotate = (transform.rotate + 90) % 360;
  applyFilters();
};

const flipImageX = () => {
  transform.flipX *= -1;
  applyFilters();
};

const flipImageY = () => {
  transform.flipY *= -1;
  applyFilters();
};

// --- Canvas 核心渲染与 Web 滤镜 ---
const applyFilters = () => {
  if (!canvasRef.value || !originalImageObj) return;
  const canvas = canvasRef.value;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rad = (transform.rotate * Math.PI) / 180;
  
  let imgW = originalImageObj.width;
  let imgH = originalImageObj.height;
  
  let outW = imgW;
  let outH = imgH;
  if (transform.rotate % 180 !== 0) {
    outW = imgH;
    outH = imgW;
  }
  
  const maxWidth = canvas.parentElement?.clientWidth || 800;
  const maxHeight = canvas.parentElement?.clientHeight || 600;
  
  const ratio = Math.min(maxWidth / outW, maxHeight / outH);
  if (ratio < 1) {
    outW = outW * ratio;
    outH = outH * ratio;
    imgW = imgW * ratio; 
    imgH = imgH * ratio;
  }
  
  canvas.width = outW;
  canvas.height = outH;

  const b = 100 + Number(filters.brightness);
  const c = 100 + Number(filters.contrast);
  const s = 100 + Number(filters.saturation);
  const sep = Number(filters.sepia);
  ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) sepia(${sep}%)`;
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad);
  ctx.scale(transform.flipX, transform.flipY);
  ctx.drawImage(originalImageObj, -imgW / 2, -imgH / 2, imgW, imgH);
  ctx.restore();
};

// --- 工作台：保存当前的编辑参数到数据库相册 ---
const saveImageMetadata = async () => {
  if (!selectedImage.value) return;
  try {
    const metadata = {
      filters: { ...filters },
      transform: { ...transform }
    };
    await updatePhotoMetadataInDB(selectedImage.value.id, true, JSON.stringify(metadata));
    selectedImage.value.is_edited = 1;
    selectedImage.value.metadata_json = JSON.stringify(metadata);
    alert("✨ 调色重构参数已成功同步并锁定至您的 SQLite 相册库中！");
    await loadPhotos();
  } catch (e) {
    console.error("保存编辑元数据失败:", e);
  }
};

// --- 配方系统 (完全 SQLite 化) ---
const saveRecipe = async () => {
  const name = prompt('给当前的参数配方起个名字吧：', '我的定制预设配方');
  if (name) {
    try {
      const paramsJson = JSON.stringify({ ...filters });
      await saveRecipeToDB(name, paramsJson);
      await loadRecipes();
    } catch (e) {
      console.error("保存配方失败:", e);
    }
  }
};

const applyRecipe = (r: RecipeRecord) => {
  try {
    const parsed = JSON.parse(r.params_json);
    Object.assign(filters, parsed);
    if (view.value === 'editor') {
      applyFilters();
    }
    alert(`🎨 已成功应用配方预设: "${r.name}"`);
  } catch (e) {
    console.error("应用配方失败:", e);
  }
};

const deleteRecipe = async (id: number, event: Event) => {
  event.stopPropagation();
  if (confirm("确定要删除该配方预设吗？")) {
    try {
      await deleteRecipeFromDB(id);
      await loadRecipes();
    } catch (e) {
      console.error("删除配方失败:", e);
    }
  }
};

// --- 重置与辅助 ---
const resetSingleFilter = (key: 'brightness' | 'contrast' | 'saturation' | 'sepia') => {
  filters[key] = 0;
  applyFilters();
};

const resetFilters = () => {
  filters.brightness = 0;
  filters.contrast = 0;
  filters.saturation = 0;
  filters.sepia = 0;
  transform.rotate = 0;
  transform.flipX = 1;
  transform.flipY = 1;
  applyFilters();
};

const exportImage = () => {
  if (!canvasRef.value) return;
  const dataUrl = canvasRef.value.toDataURL('image/png', 1.0);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `ZhiHui_Export_${Date.now()}.png`;
  a.click();
};

// 视口尺寸变化监听
window.addEventListener('resize', () => {
  if (view.value === 'editor') {
    applyFilters();
  }
});
</script>

<style scoped>
.layout {
  display: flex;
  height: 100vh;
  width: 100vw;
  background-color: var(--bg-darker);
  overflow: hidden;
}

/* 侧边栏 (毛玻璃) */
.sidebar {
  width: 280px;
  background: rgba(15, 15, 20, 0.7);
  backdrop-filter: blur(25px);
  -webkit-backdrop-filter: blur(25px);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  z-index: 10;
}

.logo {
  padding: 32px 24px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-icon {
  font-size: 26px;
  filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.5));
}

.logo-text {
  font-size: 22px;
  font-weight: 800;
  background: var(--accent-gradient);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 2px;
}

.logo-badge {
  font-size: 9px;
  background: rgba(255,255,255,0.06);
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--text-dark);
  font-weight: bold;
}

/* 导航区 */
.nav {
  list-style: none;
  padding: 0 16px;
  margin: 0;
}

.nav li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 20px;
  margin-bottom: 10px;
  border-radius: 12px;
  cursor: pointer;
  color: var(--text-muted);
  font-weight: 500;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: 1px solid transparent;
}

.nav li:hover {
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-color);
  transform: translateX(4px);
}

.nav li.active {
  background: rgba(99, 102, 241, 0.12);
  color: var(--text-color);
  border: 1px solid rgba(99, 102, 241, 0.25);
  box-shadow: 0 4px 15px rgba(99, 102, 241, 0.1);
}

.nav-icon {
  font-size: 18px;
}

.nav-label {
  font-size: 15px;
}

/* 配方列表 (卡片化) */
.recipes-section {
  margin-top: 32px;
  padding: 0 20px;
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.recipes-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.section-title {
  font-size: 11px;
  color: var(--text-dark);
  text-transform: uppercase;
  font-weight: bold;
  letter-spacing: 1px;
}

.recipe-count {
  font-size: 10px;
  background: var(--accent-gradient);
  color: white;
  padding: 2px 8px;
  border-radius: 99px;
  font-weight: bold;
}

.empty-recipes {
  color: var(--text-dark);
  font-size: 12px;
  text-align: center;
  padding: 24px 0;
  border: 1px dashed rgba(255,255,255,0.04);
  border-radius: 12px;
}

.recipe-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.recipe-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  font-size: 13px;
  color: var(--text-muted);
  cursor: pointer;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.03);
  border-radius: 10px;
  transition: all 0.3s;
  position: relative;
}

.recipe-list li:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-color);
  border-color: rgba(168, 85, 247, 0.2);
  transform: translateY(-2px);
}

.recipe-name {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn-delete-recipe {
  background: transparent;
  border: none;
  color: var(--text-dark);
  cursor: pointer;
  padding: 4px;
  font-size: 11px;
  transition: color 0.2s;
}

.btn-delete-recipe:hover {
  color: #ef4444;
}

/* 主内容区 */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-dark);
  overflow: hidden;
  position: relative;
}

/* 顶部操作栏 */
.topbar {
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--border-color);
  background: rgba(10, 10, 12, 0.8);
  z-index: 5;
}

.topbar h2 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-color);
}

.actions {
  display: flex;
  gap: 12px;
}

/* 按钮样式重塑 */
.btn-import {
  background: var(--accent-gradient);
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 13px;
  box-shadow: 0 4px 15px rgba(168, 85, 247, 0.25);
  transition: all 0.3s;
}

.btn-import:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(168, 85, 247, 0.4);
}

.btn-ai {
  background: rgba(168, 85, 247, 0.1);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.3);
  padding: 10px 20px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s;
}

.btn-ai:hover:not(:disabled) {
  background: rgba(168, 85, 247, 0.2);
  transform: translateY(-2px);
  box-shadow: var(--glow-shadow);
}

.btn-ai:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-color);
  border: 1px solid var(--border-color);
  padding: 10px 18px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.2);
}

.btn-save-meta {
  background: rgba(16, 185, 129, 0.1);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
  padding: 10px 18px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-save-meta:hover {
  background: rgba(16, 185, 129, 0.2);
  transform: translateY(-2px);
}

/* AI 跑马灯进度条 */
.ai-progress-bar {
  height: 32px;
  background: rgba(168, 85, 247, 0.05);
  border-bottom: 1px solid rgba(168, 85, 247, 0.2);
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  padding: 0 32px;
}

.ai-progress-inner {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: linear-gradient(90deg, #6366f1, #a855f7, #6366f1);
  background-size: 200% 100%;
  animation: progressGlow 2s linear infinite;
  opacity: 0.25;
  transition: width 0.3s ease;
}

@keyframes progressGlow {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}

.ai-progress-text {
  font-size: 11px;
  color: #c084fc;
  font-weight: bold;
  z-index: 2;
  letter-spacing: 0.5px;
}

/* 分类 Pill 标签筛选条 */
.category-filter-bar {
  display: flex;
  gap: 10px;
  padding: 24px 32px 10px 32px;
  overflow-x: auto;
  white-space: nowrap;
}

.pill-btn {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.04);
  color: var(--text-muted);
  padding: 8px 16px;
  border-radius: 99px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.pill-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-color);
  border-color: rgba(255,255,255,0.1);
}

.pill-btn.active {
  background: var(--accent-gradient);
  color: white;
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(168, 85, 247, 0.25);
  font-weight: 600;
}

.pill-count {
  font-size: 10px;
  background: rgba(255, 255, 255, 0.12);
  padding: 1px 6px;
  border-radius: 10px;
}

.pill-btn.active .pill-count {
  background: rgba(0, 0, 0, 0.15);
}

/* 画廊视图与网格 */
.gallery-view {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.empty-state-card {
  width: 480px;
  padding: 48px;
  border-radius: 20px;
  text-align: center;
  background: rgba(20, 20, 25, 0.4);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 24px;
  filter: drop-shadow(0 0 15px rgba(99, 102, 241, 0.3));
}

.empty-state-card h3 {
  font-size: 20px;
  margin-bottom: 12px;
}

.empty-state-card p {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 32px;
}

.gallery-container {
  padding: 0 32px 32px 32px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.grid-stats {
  font-size: 12px;
  color: var(--text-dark);
  margin-bottom: 16px;
  font-weight: 500;
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;
}

.photo-item {
  aspect-ratio: 1;
  border-radius: 14px;
  overflow: hidden;
  background: #141418;
  border: 1px solid rgba(255, 255, 255, 0.03);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
  position: relative;
}

.photo-item:hover {
  transform: translateY(-5px) scale(1.02);
  border-color: rgba(168, 85, 247, 0.35);
  box-shadow: 0 12px 32px rgba(168, 85, 247, 0.15);
}

.img-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
}

.photo-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.photo-item:hover img {
  transform: scale(1.06);
}

.edited-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(16, 185, 129, 0.9);
  color: white;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
  box-shadow: 0 2px 8px rgba(0,0,0,0.3);
}

/* 照片浮层 Hover 动画 */
.photo-overlay {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.4) 60%, transparent 100%);
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  opacity: 0;
  height: 70%;
  transition: opacity 0.3s;
}

.photo-item:hover .photo-overlay {
  opacity: 1;
}

.photo-actions {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  gap: 6px;
}

.btn-card-ai, .btn-card-delete {
  background: rgba(0, 0, 0, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: white;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  font-size: 12px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
  transition: all 0.2s;
}

.btn-card-ai:hover {
  background: rgba(168, 85, 247, 0.8);
  border-color: transparent;
}

.btn-card-delete:hover {
  background: rgba(239, 68, 68, 0.8);
  border-color: transparent;
}

.photo-name {
  font-size: 13px;
  font-weight: 600;
  color: white;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin: 0 0 8px 0;
}

.photo-tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.photo-tag-badge {
  font-size: 10px;
  background: rgba(168, 85, 247, 0.2);
  color: #d8b4fe;
  border: 1px solid rgba(168, 85, 247, 0.3);
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: bold;
  backdrop-filter: blur(4px);
}

.photo-tag-badge .conf {
  opacity: 0.7;
  font-weight: normal;
}

.photo-tag-badge.unclassified {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-dark);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

/* 编辑器视图 */
.editor-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.canvas-workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 24px;
  position: relative;
  background-image: radial-gradient(rgba(255,255,255,0.015) 1.5px, transparent 1.5px);
  background-size: 24px 24px;
  overflow: hidden;
}

.canvas-container {
  flex: 1;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
}

canvas {
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7);
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.04);
}

.empty-editor {
  color: var(--text-dark);
}

/* 底部快速通道轮播条 */
.quick-carousel-bar {
  height: 84px;
  width: 100%;
  max-width: 800px;
  background: rgba(20, 20, 25, 0.4);
  border: 1px solid var(--border-color);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  margin-top: 16px;
  display: flex;
  gap: 12px;
  padding: 10px;
  overflow-x: auto;
  align-items: center;
}

.carousel-item {
  width: 64px;
  height: 64px;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  opacity: 0.5;
  transition: all 0.3s;
  flex-shrink: 0;
  border: 2px solid transparent;
}

.carousel-item:hover {
  opacity: 0.8;
  transform: scale(1.05);
}

.carousel-item.active {
  opacity: 1;
  border-color: var(--accent-secondary);
  box-shadow: var(--glow-shadow);
  transform: scale(1.08);
}

.carousel-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 右侧属性调节面板 */
.property-panel {
  width: 320px;
  background: rgba(15, 15, 20, 0.75);
  backdrop-filter: blur(25px);
  -webkit-backdrop-filter: blur(25px);
  border-left: 1px solid var(--border-color);
  padding: 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  z-index: 10;
}

.panel-header {
  margin-bottom: 28px;
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 16px;
}

.panel-header h3 {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 6px 0;
}

.editor-badge {
  font-size: 10px;
  background: rgba(99,102,241,0.1);
  color: #818cf8;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: bold;
}

.panel-section {
  margin-bottom: 36px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 8px;
}

.section-title {
  color: var(--text-muted);
  font-size: 12px;
  text-transform: uppercase;
  font-weight: bold;
  letter-spacing: 1px;
  margin: 0;
}

.tip-reset {
  font-size: 10px;
  color: var(--text-dark);
}

/* 底片信息卡 */
.metadata-card {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.03);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  align-items: center;
}

.m-label {
  color: var(--text-dark);
}

.m-val {
  color: var(--text-color);
  max-width: 160px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: right;
}

.m-val.highlight {
  color: #c084fc;
  cursor: pointer;
  font-weight: bold;
}

.m-val.highlight:hover {
  text-decoration: underline;
}

/* 按钮网格 */
.btn-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.action-btn {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255,255,255,0.04);
  color: var(--text-muted);
  padding: 12px 10px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  transition: all 0.3s;
}

.action-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-color);
  border-color: rgba(255,255,255,0.1);
  transform: translateY(-2px);
}

.action-btn:first-child {
  grid-column: span 2;
  flex-direction: row;
  justify-content: center;
}

.act-icon {
  font-size: 16px;
}

/* 色彩调色控制 */
.control-group {
  margin-bottom: 22px;
}

.label-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 500;
}

.label-row .value {
  color: #818cf8;
  font-variant-numeric: tabular-nums;
  font-weight: bold;
  cursor: pointer;
}
</style>