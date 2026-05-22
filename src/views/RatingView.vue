<template>
  <Topbar title="⭐ 智能评级挑选工作台">
    <template #actions>
      <button
        class="btn btn-ai-auto"
        @click="runAutoEvaluateAll"
        :disabled="isAiEvaluating"
      >
        {{ isAiEvaluating ? '🤖 AI 评估中...' : '🤖 AI 一键自动评分挑选' }}
      </button>
      <span v-if="aiStore.isSimulationMode" class="sim-badge" title="AI 模型未加载，当前为离线模拟模式">
        ⚠️ 模拟模式
      </span>
      <button class="btn btn-secondary" @click="$router.push('/gallery')">返回相册</button>
      <button 
        class="btn btn-danger btn-purge" 
        v-if="rejectedCount > 0"
        @click="purgeAllRejected"
      >
        🔴 物理粉碎已废弃照片 ({{ rejectedCount }}张)
      </button>
    </template>
  </Topbar>

  <div class="rating-layout" v-if="galleryStore.images.length > 0">
    <!-- 左侧大图预览展示区 -->
    <div class="preview-stage" tabindex="0" @keydown="handleKeyDown" ref="stageRef">
      <!-- 空状态兜底，当前筛选子集无照片时显示 -->
      <div class="empty-stage" v-if="activePhotos.length === 0">
        <span class="empty-stage-icon">🔍</span>
        <p class="empty-stage-text">当前筛选子集下没有照片</p>
        <button class="btn btn-secondary btn-sm" @click="filterSelection = 'all'">显示全部照片</button>
      </div>

      <div class="stage-wrapper" v-else-if="currentPhoto">
        <!-- 主大图渲染，带平滑加载交互与毛玻璃炫酷背景 -->
        <div class="glass-bg-wrapper">
          <img :src="currentPhoto?.src" class="glass-bg" />
        </div>
        <img :src="currentPhoto?.src" class="main-image" @click="focusStage" />
        
        <!-- 大图上方的快速 Pick/Reject/星级浮标（带毛玻璃高科技感） -->
        <div class="overlay-badge" :class="currentPhoto?.flag" v-if="currentPhoto?.flag && currentPhoto?.flag !== 'none'">
          {{ currentPhoto?.flag === 'picked' ? '👍 Picked' : '👎 Rejected' }}
        </div>

        <div class="overlay-stars" v-if="(currentPhoto?.rating ?? 0) > 0">
          <span v-for="n in (currentPhoto?.rating || 0)" :key="n">★</span>
        </div>

        <!-- 左右切换漂浮箭头 -->
        <button class="nav-arrow prev" @click.stop="prevPhoto">‹</button>
        <button class="nav-arrow next" @click.stop="nextPhoto">›</button>
      </div>

      <!-- 电影胶片条 Filmstrip -->
      <div class="filmstrip-bar" v-if="activePhotos.length > 0">
        <div 
          class="filmstrip-track"
          :style="{ transform: `translateX(calc(50% - ${currentIndex * 94 + 47}px))` }"
        >
          <div 
            v-for="(img, idx) in activePhotos" 
            :key="img.id"
            class="filmstrip-item"
            :class="{ active: idx === currentIndex }"
            @click="jumpToPhoto(idx)"
          >
            <img :src="img.src" />
            <div class="filmstrip-dot" :class="img.flag"></div>
          </div>
        </div>
      </div>

      <!-- 智能 AI 评分处理蒙版 -->
      <div class="ai-processing-overlay" v-if="isAiEvaluating">
        <div class="ai-processing-card">
          <div class="spinner-neon"></div>
          <div class="ai-processing-title">🤖 AI 智能评级挑选进行中...</div>
          <div class="ai-progress-bar-container">
            <div 
              class="ai-progress-bar-fill" 
              :style="{ width: `${aiEvaluateProgress.total > 0 ? (aiEvaluateProgress.current / aiEvaluateProgress.total) * 100 : 0}%` }"
            ></div>
          </div>
          <div class="ai-progress-text">
            正在评估 ({{ aiEvaluateProgress.current }} / {{ aiEvaluateProgress.total }})
          </div>
          <div class="ai-step-desc">
            {{ currentEvaluatingStepText }}
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧极速评级挑选与选片看板控制台 -->
    <aside class="control-desk glassmorphism">
      <div class="desk-section">
        <h4 class="section-title">🖼️ 当前底片</h4>
        <div class="photo-info-card">
          <div class="info-row">
            <span class="info-label">文件名:</span>
            <span class="info-value highlight" :title="currentPhoto?.filename">{{ currentPhoto?.filename || '-' }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">AI 分类:</span>
            <span class="info-value badge-ai">{{ currentPhoto?.aiTag || '未分类' }}</span>
          </div>
        </div>
      </div>

      <div class="desk-section" v-if="currentPhoto">
        <h4 class="section-title">⭐ 评级打星</h4>
        <div class="star-rating-box">
          <span 
            v-for="star in 5" 
            :key="star"
            class="star-btn"
            :class="{ active: (hoverStar !== -1 ? hoverStar : (currentPhoto?.rating || 0)) >= star }"
            @mouseenter="hoverStar = star"
            @mouseleave="hoverStar = -1"
            @click="setRating(star)"
          >★</span>
          <button class="btn-clear-stars" @click="setRating(0)" title="清空星级">✕</button>
        </div>
        <p class="section-tip">可按键盘数字键 <kbd>1</kbd> ~ <kbd>5</kbd> 极速打星，按 <kbd>0</kbd> 清除</p>
      </div>

      <div class="desk-section" v-if="currentPhoto">
        <h4 class="section-title">🏷️ 挑选标记</h4>
        <div class="flag-toggle-capsule">
          <button 
            class="flag-btn btn-pick" 
            :class="{ active: currentPhoto?.flag === 'picked' }"
            @click="setFlag('picked')"
          >
            👍 Pick 保留
          </button>
          <button 
            class="flag-btn btn-reject" 
            :class="{ active: currentPhoto?.flag === 'rejected' }"
            @click="setFlag('rejected')"
          >
            👎 Reject 废弃
          </button>
          <button 
            class="flag-btn btn-none" 
            :class="{ active: !currentPhoto?.flag || currentPhoto?.flag === 'none' }"
            @click="setFlag('none')"
          >
            无标记
          </button>
        </div>
        <p class="section-tip">快捷键: <kbd>P</kbd> 保留 | <kbd>R</kbd> 废弃 | <kbd>N</kbd> 清除</p>
      </div>

      <!-- 选片看板仪表盘 -->
      <div class="desk-section dashboard-card">
        <h4 class="section-title">📊 选片仪表盘</h4>
        <div class="filter-toggles">
          <button class="filter-pill" :class="{ active: filterSelection === 'all' }" @click="setFilterMode('all')">
            全部 ({{ galleryStore.images.length }})
          </button>
          <button class="filter-pill" :class="{ active: filterSelection === 'picked' }" @click="setFilterMode('picked')">
            👍 保留 ({{ pickedCount }})
          </button>
          <button class="filter-pill" :class="{ active: filterSelection === 'rejected' }" @click="setFilterMode('rejected')">
            👎 废弃 ({{ rejectedCount }})
          </button>
        </div>

        <!-- 彩虹环形/条形比例指示图 -->
        <div class="stat-progress-bar">
          <div class="progress-segment picked" :style="{ width: `${totalCount ? (pickedCount / totalCount) * 100 : 0}%` }" title="保留比例"></div>
          <div class="progress-segment rejected" :style="{ width: `${totalCount ? (rejectedCount / totalCount) * 100 : 0}%` }" title="废弃比例"></div>
        </div>

        <div class="dashboard-stats">
          <div class="stat-item">
            <span class="stat-dot picked"></span>
            <span class="stat-name">保留率:</span>
            <span class="stat-val">{{ totalCount ? Math.round((pickedCount / totalCount) * 100) : 0 }}%</span>
          </div>
          <div class="stat-item">
            <span class="stat-dot rejected"></span>
            <span class="stat-name">废弃率:</span>
            <span class="stat-val">{{ totalCount ? Math.round((rejectedCount / totalCount) * 100) : 0 }}%</span>
          </div>
        </div>
      </div>

      <!-- 快捷键提示大卡片 -->
      <div class="desk-section hotkey-guide">
        <h4 class="section-title">⌨️ 快捷选片指南</h4>
        <div class="hotkey-list">
          <div class="hotkey-row"><kbd>←</kbd> / <kbd>→</kbd> <span>切换前后照片</span></div>
          <div class="hotkey-row"><kbd>1</kbd> ~ <kbd>5</kbd> <span>打对应星级</span></div>
          <div class="hotkey-row"><kbd>0</kbd> <span>清除评级星标</span></div>
          <div class="hotkey-row"><kbd>P</kbd> <span>标记为 👍 保留</span></div>
          <div class="hotkey-row"><kbd>R</kbd> <span>标记为 👎 废弃</span></div>
          <div class="hotkey-row"><kbd>Delete</kbd> <span>🔴 彻底物理删除</span></div>
        </div>
      </div>
    </aside>
  </div>

  <!-- 空照片导入提示面板 -->
  <div class="empty-state-container" v-else>
    <EmptyState @action="galleryStore.importFolder()" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from 'vue';
import { useGalleryStore } from '../stores/gallery';
import { useAIStore } from '../stores/ai';
import Topbar from '../components/layout/Topbar.vue';
import EmptyState from '../components/gallery/EmptyState.vue';
import type { ImageFile } from '../types';

const galleryStore = useGalleryStore();
const aiStore = useAIStore();
const currentIndex = ref(0);
const hoverStar = ref(-1);
const filterSelection = ref<'all' | 'picked' | 'rejected' | 'none'>('all');
const stageRef = ref<HTMLElement | null>(null);

// ── AI 自动评分挑选响应式状态 ──
const isAiEvaluating = ref(false);
const aiEvaluateProgress = ref({ current: 0, total: 0 });
const currentEvaluatingPhotoName = ref('');
const currentEvaluatingStep = ref<'diagnostics' | 'tagging' | 'evaluating' | 'saving' | ''>('');

const currentEvaluatingStepText = computed(() => {
  if (!currentEvaluatingPhotoName.value) return '准备运行 AI 神经网络模型中...';
  const prefix = `[${currentEvaluatingPhotoName.value}] `;
  switch (currentEvaluatingStep.value) {
    case 'diagnostics': return `${prefix}正在进行底层模糊度与曝光度度量分析...`;
    case 'tagging': return `${prefix}正在调用 ONNX 深度学习模型识别场景标签...`;
    case 'evaluating': return `${prefix}正在融合置信度进行美学评分与分流推荐...`;
    case 'saving': return `${prefix}正在持久化评估数据至本地 SQLite 数据库...`;
    default: return `${prefix}正在分析图像特征...`;
  }
});

// ── 一键 AI 自动打分挑选 ──
async function runAutoEvaluateAll() {
  const photos = galleryStore.images;
  // 仅针对尚未评估且无挑选标记的底片进行自动操作，保护用户成果
  const targetPhotos = photos.filter(img => (img.rating === 0 || !img.rating) && (!img.flag || img.flag === 'none'));

  if (targetPhotos.length === 0) {
    alert("ℹ️ 当前相册中没有需要自动评分的底片。\n（所有底片均已评估完毕，AI 自动评分仅处理未做任何评估打分和标记的底片）");
    return;
  }

  const doubleConfirm = confirm(
    `🤖 智能评级挑选 — AI一键评估 🤖\n\n` +
    `系统将对相册中尚未做过评估的 ${targetPhotos.length} 张原片运行“AI智能画质诊断与清晰美学分析”算法！\n` +
    `我们将自动：\n` +
    `1. 评估是否有严重模糊或严重欠曝/过曝（自动归为 1星/👎 Rejected）\n` +
    `2. 补齐底片 AI 分类与场景识别置信度（美学高置信度归为 4~5星/👍 Picked）\n\n` +
    `该算法具有防呆保护，绝不会覆盖您已经手动评估的数据。\n\n` +
    `您确定要开始智能自动选片吗？`
  );
  if (!doubleConfirm) return;

  isAiEvaluating.value = true;
  aiEvaluateProgress.value = { current: 0, total: targetPhotos.length };

  let picked = 0;
  let rejected = 0;
  let skipped = 0;

  try {
    for (const img of targetPhotos) {
      currentEvaluatingPhotoName.value = img.filename;
      
      const result = await galleryStore.runAutoEvaluate(img, (step) => {
        currentEvaluatingStep.value = step;
      });

      if (result.flag === 'picked') picked++;
      else if (result.flag === 'rejected') rejected++;
      else skipped++;

      aiEvaluateProgress.value.current++;
    }

    await galleryStore.loadPhotos();

    if (currentIndex.value >= activePhotos.value.length) {
      currentIndex.value = Math.max(0, activePhotos.value.length - 1);
    }

    alert(
      `🎉 AI 一键智能评级挑选完成！\n\n` +
      `已自动评估未标记照片: ${targetPhotos.length} 张\n` +
      `👍 自动精选 (4~5星/Picked): ${picked} 张\n` +
      `👎 自动筛除 (1星/Rejected): ${rejected} 张\n` +
      `⚖️ 保留未标记 (3星/None): ${skipped} 张\n\n` +
      `（系统已自动持久化 SQLite 数据库。有缺陷的底片现在可以一键物理彻底粉碎！）`
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    alert(`🚨 智能评估挑选时出错: ${msg}`);
  } finally {
    isAiEvaluating.value = false;
    currentEvaluatingPhotoName.value = '';
    currentEvaluatingStep.value = '';
    focusStage();
  }
}

// ── 统计值计算 ──
const totalCount = computed(() => galleryStore.images.length);
const pickedCount = computed(() => galleryStore.images.filter(img => img.flag === 'picked').length);
const rejectedCount = computed(() => galleryStore.images.filter(img => img.flag === 'rejected').length);

// 根据过滤器状态解算当前的活动照片子集
const activePhotos = computed(() => {
  const list = galleryStore.images;
  if (filterSelection.value === 'all') return list;
  if (filterSelection.value === 'picked') return list.filter(img => img.flag === 'picked');
  if (filterSelection.value === 'rejected') return list.filter(img => img.flag === 'rejected');
  if (filterSelection.value === 'none') return list.filter(img => !img.flag || img.flag === 'none');
  return list;
});

const currentPhoto = computed<ImageFile | null>(() => {
  return activePhotos.value[currentIndex.value] || null;
});

onMounted(async () => {
  await galleryStore.loadPhotos();
  focusStage();
  window.addEventListener('keydown', handleGlobalKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeyDown);
});

// 重置索引保护
watch(activePhotos, (newPhotos) => {
  if (currentIndex.value >= newPhotos.length) {
    currentIndex.value = Math.max(0, newPhotos.length - 1);
  }
});

function focusStage() {
  stageRef.value?.focus();
}

function prevPhoto() {
  if (activePhotos.value.length === 0) return;
  currentIndex.value = (currentIndex.value - 1 + activePhotos.value.length) % activePhotos.value.length;
}

function nextPhoto() {
  if (activePhotos.value.length === 0) return;
  currentIndex.value = (currentIndex.value + 1) % activePhotos.value.length;
}

function jumpToPhoto(idx: number) {
  currentIndex.value = idx;
}

function setFilterMode(mode: 'all' | 'picked' | 'rejected' | 'none') {
  filterSelection.value = mode;
  currentIndex.value = 0;
  focusStage();
}

// ── 打分与挑选逻辑 ──
async function setRating(stars: number) {
  if (!currentPhoto.value) return;
  await galleryStore.updateRating(currentPhoto.value.id, stars);
}

async function setFlag(flag: 'picked' | 'rejected' | 'none') {
  if (!currentPhoto.value) return;
  await galleryStore.updateFlag(currentPhoto.value.id, flag);
}

// ── 物理彻底删除单个 ──
async function handleDeleteCurrent() {
  if (!currentPhoto.value) return;
  const targetPhoto = currentPhoto.value;
  const filename = targetPhoto.filename;

  const doubleConfirm = confirm(
    `⚠️⚠️⚠️ 警告：物理彻底删除操作 ⚠️⚠️⚠️\n\n` +
    `您即将物理擦除当前磁盘源文件 "${filename}"！\n` +
    `此操作无法撤回，文件将永久销毁，且不经过回收站！\n\n` +
    `您确定真的要彻底物理删除当前照片吗？`
  );

  if (doubleConfirm) {
    await galleryStore.deleteSelectedPhotos([targetPhoto.id]);
    if (currentIndex.value >= activePhotos.value.length) {
      currentIndex.value = Math.max(0, activePhotos.value.length - 1);
    }
    focusStage();
  }
}

// ── 一键粉碎所有被废弃的 Rejected 照片 ──
async function purgeAllRejected() {
  const toDelete = galleryStore.images.filter(img => img.flag === 'rejected');
  if (toDelete.length === 0) return;

  const doubleConfirm = confirm(
    `🚨🚨🚨 重大操作提示 🚨🚨🚨\n\n` +
    `您即将一键【物理彻底粉碎】当前相册内所有被标记为 👎 Rejected 的 ${toDelete.length} 张照片！\n` +
    `它们在 Windows 磁盘中的物理源文件将被强行彻底抹除！\n\n` +
    `此操作绝对不可逆！您真的确定要销毁这 ${toDelete.length} 张废弃底片吗？`
  );

  if (doubleConfirm) {
    const ids = toDelete.map(img => img.id);
    await galleryStore.deleteSelectedPhotos(ids);
    currentIndex.value = 0;
    filterSelection.value = 'all';
    alert(`🎉 成功粉碎物理磁盘中的 ${toDelete.length} 张废弃原片，并完成了级联数据清理！`);
    focusStage();
  }
}

// ── 全局与局部键盘快捷键 ──
function handleGlobalKeyDown(e: KeyboardEvent) {
  // 防范在输入框中打字时误触发快捷键
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
    return;
  }
  handleKeyDown(e);
}

function handleKeyDown(e: KeyboardEvent) {
  if (activePhotos.value.length === 0 || !currentPhoto.value) return;

  const key = e.key.toLowerCase();
  
  if (e.key >= '0' && e.key <= '5') {
    e.preventDefault();
    setRating(parseInt(e.key));
  } else if (key === 'p') {
    e.preventDefault();
    setFlag('picked');
  } else if (key === 'r') {
    e.preventDefault();
    setFlag('rejected');
  } else if (key === 'n') {
    e.preventDefault();
    setFlag('none');
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    prevPhoto();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    nextPhoto();
  } else if (e.key === 'Delete') {
    e.preventDefault();
    handleDeleteCurrent();
  }
}
</script>

<style scoped>
.rating-layout {
  flex: 1;
  display: flex;
  overflow: hidden;
  height: calc(100vh - 70px);
}

/* 左侧大图预览 stage */
.preview-stage {
  flex: 1;
  background: #090d16;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  outline: none; /* 键盘捕获焦点 */
}

.empty-stage {
  text-align: center;
  color: var(--text-disabled);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  z-index: 10;
}
.empty-stage-icon {
  font-size: 48px;
}
.empty-stage-text {
  font-size: 15px;
  font-weight: 500;
}

.stage-wrapper {
  flex: 1;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  overflow: hidden;
}

/* 极致炫酷毛玻璃背景衬托 */
.glass-bg-wrapper {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  overflow: hidden;
  filter: blur(40px) brightness(0.25);
  transform: scale(1.1);
  z-index: 0;
  pointer-events: none;
}
.glass-bg {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.main-image {
  max-width: 85%;
  max-height: 75%;
  object-fit: contain;
  z-index: 1;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.85);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: pointer;
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.main-image:hover {
  transform: scale(1.015);
}

/* 漂浮指示标记 */
.overlay-badge {
  position: absolute;
  top: 32px;
  left: 32px;
  z-index: 5;
  padding: 8px 18px;
  border-radius: 99px;
  font-size: 13px;
  font-weight: bold;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.15);
  box-shadow: 0 8px 32px rgba(0,0,0,0.3);
  letter-spacing: 0.5px;
}
.overlay-badge.picked {
  background: rgba(16, 185, 129, 0.35);
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.3);
}
.overlay-badge.rejected {
  background: rgba(239, 68, 68, 0.35);
  color: #fca5a5;
  border-color: rgba(252, 165, 165, 0.3);
}

.overlay-stars {
  position: absolute;
  bottom: 110px;
  z-index: 5;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(10px);
  padding: 6px 18px;
  border-radius: 99px;
  border: 1px solid rgba(255, 255, 255, 0.05);
  color: #f59e0b;
  font-size: 18px;
  letter-spacing: 2px;
}

/* 左右导航箭头 */
.nav-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.05);
  color: white;
  font-size: 40px;
  width: 56px;
  height: 56px;
  border-radius: 99px;
  cursor: pointer;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.25s ease;
}
.nav-arrow:hover {
  background: rgba(168, 85, 247, 0.3);
  border-color: rgba(168, 85, 247, 0.4);
  transform: translateY(-50%) scale(1.08);
}
.nav-arrow.prev { left: 24px; }
.nav-arrow.next { right: 24px; }

/* 电影胶片横条 Filmstrip */
.filmstrip-bar {
  width: 100%;
  height: 96px;
  background: rgba(10, 15, 30, 0.85);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  position: relative;
  overflow: hidden;
  z-index: 3;
}
.filmstrip-track {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 100%;
  position: absolute;
  left: 0;
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  padding: 0 16px;
}
.filmstrip-item {
  width: 80px;
  height: 60px;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  border: 2px solid rgba(255, 255, 255, 0.05);
  transition: all 0.3s ease;
  position: relative;
  flex-shrink: 0;
  opacity: 0.45;
}
.filmstrip-item:hover {
  opacity: 0.85;
  transform: translateY(-3px);
}
.filmstrip-item.active {
  opacity: 1;
  border-color: #a855f7;
  box-shadow: 0 0 12px rgba(168, 85, 247, 0.6);
  transform: translateY(-3px) scale(1.05);
}
.filmstrip-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.filmstrip-dot {
  position: absolute;
  top: 4px; right: 4px;
  width: 6px; height: 6px;
  border-radius: 99px;
  box-shadow: 0 0 4px rgba(0,0,0,0.8);
}
.filmstrip-dot.picked { background: #10b981; }
.filmstrip-dot.rejected { background: #ef4444; }

/* 右侧控制中心 */
.control-desk {
  width: 320px;
  padding: 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
  flex-shrink: 0;
  z-index: 10;
  border-left: 1px solid var(--border-default);
  background: rgba(15, 23, 42, 0.45);
}

.desk-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 700;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.section-tip {
  font-size: 11px;
  color: var(--text-disabled);
  margin-top: 4px;
}
.section-tip kbd {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 10px;
  margin: 0 2px;
  color: #c084fc;
}

/* 照片信息卡片 */
.photo-info-card {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.04);
  border-radius: 8px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}
.info-label {
  color: var(--text-disabled);
}
.info-value {
  color: var(--text-primary);
  font-weight: 500;
}
.info-value.highlight {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.badge-ai {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}

/* 五星打分星盒 */
.star-rating-box {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.04);
  padding: 10px 14px;
  border-radius: 8px;
  width: fit-content;
}
.star-btn {
  font-size: 26px;
  color: rgba(255,255,255,0.1);
  cursor: pointer;
  transition: all 0.15s ease;
}
.star-btn.active {
  color: #f59e0b;
  text-shadow: 0 0 10px rgba(245, 158, 11, 0.4);
}
.star-btn:hover {
  transform: scale(1.15);
}
.btn-clear-stars {
  background: transparent;
  border: none;
  color: var(--text-disabled);
  cursor: pointer;
  font-size: 14px;
  margin-left: 12px;
  transition: color 0.2s;
}
.btn-clear-stars:hover {
  color: #ef4444;
}

/* 挑选状态胶囊 */
.flag-toggle-capsule {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.flag-btn {
  width: 100%;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.04);
  background: rgba(255,255,255,0.02);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.flag-btn:hover {
  background: rgba(255,255,255,0.05);
}
.flag-btn.btn-pick.active {
  background: rgba(16, 185, 129, 0.15);
  border-color: rgba(16, 185, 129, 0.35);
  color: #34d399;
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.15);
}
.flag-btn.btn-reject.active {
  background: rgba(239, 68, 68, 0.15);
  border-color: rgba(239, 68, 68, 0.35);
  color: #fca5a5;
  box-shadow: 0 0 12px rgba(239, 68, 68, 0.15);
}
.flag-btn.btn-none.active {
  background: rgba(255,255,255,0.08);
  border-color: rgba(255,255,255,0.15);
  color: var(--text-primary);
}

/* 仪表盘统计卡片 */
.dashboard-card {
  background: rgba(255, 255, 255, 0.01);
  border: 1px solid rgba(255, 255, 255, 0.04);
  border-radius: 10px;
  padding: 16px;
}
.filter-toggles {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
}
.filter-pill {
  width: 100%;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s;
}
.filter-pill:hover {
  background: rgba(255,255,255,0.03);
}
.filter-pill.active {
  background: rgba(168, 85, 247, 0.15);
  border-color: rgba(168, 85, 247, 0.3);
  color: #c084fc;
}

.stat-progress-bar {
  display: flex;
  height: 8px;
  border-radius: 99px;
  overflow: hidden;
  background: rgba(255,255,255,0.05);
  margin-bottom: 12px;
}
.progress-segment {
  height: 100%;
  transition: width 0.3s ease;
}
.progress-segment.picked { background: #10b981; }
.progress-segment.rejected { background: #ef4444; }

.dashboard-stats {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.stat-item {
  display: flex;
  align-items: center;
  font-size: 11px;
  color: var(--text-secondary);
}
.stat-dot {
  width: 6px;
  height: 6px;
  border-radius: 99px;
  margin-right: 8px;
}
.stat-dot.picked { background: #10b981; }
.stat-dot.rejected { background: #ef4444; }
.stat-name { flex: 1; }
.stat-val { font-weight: bold; color: var(--text-primary); }

/* 快捷键提示卡片 */
.hotkey-guide {
  background: rgba(158, 110, 251, 0.03);
  border: 1px dashed rgba(168, 85, 247, 0.25);
  border-radius: 10px;
  padding: 16px;
}
.hotkey-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hotkey-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  color: var(--text-secondary);
}
.hotkey-row kbd {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255,255,255,0.1);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: bold;
  color: #c084fc;
}
.hotkey-row span {
  color: var(--text-disabled);
}

/* 物理粉碎按钮 */
.btn-purge {
  background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%) !important;
  color: white !important;
  font-weight: bold !important;
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.25);
  transition: all 0.25s ease !important;
  border: none !important;
}
.btn-purge:hover {
  transform: scale(1.03);
  box-shadow: 0 6px 16px rgba(239, 68, 68, 0.45);
  background: linear-gradient(135deg, #f87171 0%, #dc2626 100%) !important;
}

.empty-state-container {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
}

.sim-badge {
  font-size: 11px;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.3);
  color: #f59e0b;
  padding: 4px 10px;
  border-radius: 99px;
  white-space: nowrap;
  font-weight: 500;
  margin-left: 8px;
}

/* 智能 AI 按钮样式 */
.btn-ai-auto {
  background: linear-gradient(135deg, #a855f7 0%, #6366f1 100%) !important;
  color: white !important;
  font-weight: bold !important;
  box-shadow: 0 4px 14px rgba(168, 85, 247, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  position: relative;
  overflow: hidden;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1) !important;
}
.btn-ai-auto:hover:not(:disabled) {
  transform: translateY(-1px) scale(1.02);
  box-shadow: 0 6px 20px rgba(168, 85, 247, 0.55), 0 0 10px rgba(99, 102, 241, 0.3);
  background: linear-gradient(135deg, #c084fc 0%, #818cf8 100%) !important;
}
.btn-ai-auto:active:not(:disabled) {
  transform: translateY(1px) scale(0.98);
}
.btn-ai-auto:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}

/* AI 处理遮罩层 */
.ai-processing-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(10, 15, 30, 0.75);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  z-index: 999;
  display: flex;
  justify-content: center;
  align-items: center;
  animation: fadeInOverlay 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes fadeInOverlay {
  from { opacity: 0; }
  to { opacity: 1; }
}

.ai-processing-card {
  width: 420px;
  background: rgba(20, 26, 46, 0.85);
  border: 1px solid rgba(168, 85, 247, 0.3);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5), 0 0 30px rgba(168, 85, 247, 0.15);
  border-radius: 16px;
  padding: 32px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

/* 霓虹呼吸 Spinner */
.spinner-neon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  position: relative;
  background: conic-gradient(from 0deg, transparent 30%, #a855f7, #6366f1);
  animation: spinNeon 1.2s linear infinite;
  margin-bottom: 24px;
  box-shadow: 0 0 20px rgba(168, 85, 247, 0.4);
}
.spinner-neon::after {
  content: '';
  position: absolute;
  top: 4px; left: 4px; right: 4px; bottom: 4px;
  background: #0d1224;
  border-radius: 50%;
}

@keyframes spinNeon {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.ai-processing-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 20px;
  letter-spacing: 0.5px;
  background: linear-gradient(90deg, #c084fc, #818cf8);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

/* 进度条 */
.ai-progress-bar-container {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 99px;
  overflow: hidden;
  margin-bottom: 12px;
  border: 1px solid rgba(255, 255, 255, 0.03);
}
.ai-progress-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #a855f7, #6366f1);
  border-radius: 99px;
  box-shadow: 0 0 8px rgba(168, 85, 247, 0.6);
  transition: width 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.ai-progress-text {
  font-size: 13px;
  font-weight: 600;
  color: #c084fc;
  margin-bottom: 16px;
}

.ai-step-desc {
  font-size: 11px;
  color: var(--text-disabled);
  font-family: var(--font-mono, monospace);
  background: rgba(0, 0, 0, 0.2);
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.03);
  width: 100%;
  word-break: break-all;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
