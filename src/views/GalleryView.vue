<template>
  <Topbar :title="galleryStore.currentPath ? `📁 ${galleryStore.currentPath}` : '📸 智绘 · 本地智能图片库'">
    <template #actions>
      <button
        v-if="galleryStore.images.length > 0"
        class="btn btn-primary"
        :disabled="galleryStore.isAITagging"
        @click="handleAITaggingClick()"
      >
        <span>{{ galleryStore.isAITagging ? '⚡ AI 识别中...' : '🧠 AI 智能分类' }}</span>
      </button>
      <span v-if="aiStore.isSimulationMode && galleryStore.images.length > 0" class="sim-badge" title="AI 模型未加载，当前为离线模拟模式">
        ⚠️ 模拟模式
      </span>
      <button class="btn btn-primary" @click="galleryStore.importFolder()">
        导入文件夹
      </button>
    </template>
  </Topbar>

  <!-- AI 进度条 -->
  <div class="ai-progress-bar" v-if="galleryStore.isAITagging">
    <div
      class="ai-progress-inner"
      :style="{ width: `${(galleryStore.aiProgress.current / galleryStore.aiProgress.total) * 100}%` }"
    ></div>
    <span class="ai-progress-text">
      正在通过本地 AI 识别相册照片: {{ galleryStore.aiProgress.current }} / {{ galleryStore.aiProgress.total }}
    </span>
  </div>

  <EmptyState
    v-if="galleryStore.images.length === 0"
    @action="galleryStore.importFolder()"
  />

  <div class="gallery-view" v-else>
    <div class="filter-header-container">
      <CategoryFilter
        v-model="galleryStore.activeCategory"
        :categories="galleryStore.categories"
        :images="galleryStore.images"
      />
      <button 
        class="btn-advanced-toggle" 
        :class="{ active: showAdvancedFilter }"
        @click="showAdvancedFilter = !showAdvancedFilter"
      >
        🔍 {{ showAdvancedFilter ? '收起筛选' : '高级筛选' }}
      </button>
    </div>

    <!-- 高级折叠筛选磨砂面板 -->
    <transition name="drawer">
      <div class="advanced-filter-panel" v-if="showAdvancedFilter">
        <!-- 评分筛选 -->
        <div class="filter-group">
          <span class="filter-label">⭐ 照片星级:</span>
          <div class="filter-options">
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterRating === -1 }" 
              @click="filterRating = -1"
            >不限</button>
            <button 
              v-for="star in [0, 1, 2, 3, 4, 5]" 
              :key="star"
              class="filter-opt-btn" 
              :class="{ active: filterRating === star }" 
              @click="filterRating = star"
            >
              {{ star === 0 ? '无星' : star + ' 星' }}
            </button>
          </div>
        </div>

        <!-- 喜爱标记筛选 -->
        <div class="filter-group">
          <span class="filter-label">🏷️ 喜爱标记:</span>
          <div class="filter-options">
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterFlag === 'all' }" 
              @click="filterFlag = 'all'"
            >不限</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterFlag === 'picked' }" 
              @click="filterFlag = 'picked'"
            >👍 Picked (保留)</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterFlag === 'rejected' }" 
              @click="filterFlag = 'rejected'"
            >👎 Rejected (废弃)</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterFlag === 'none' }" 
              @click="filterFlag = 'none'"
            >无标记</button>
          </div>
        </div>

        <!-- 质量缺陷筛选 -->
        <div class="filter-group">
          <span class="filter-label">⚠️ 质量缺陷:</span>
          <div class="filter-options">
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterIssues.size === 0 }" 
              @click="filterIssues.clear()"
            >不限</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterIssues.has('overexposure') }" 
              @click="toggleIssueFilter('overexposure')"
            >⚠️ 严重过曝</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterIssues.has('underexposure') }" 
              @click="toggleIssueFilter('underexposure')"
            >🌑 严重欠曝</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterIssues.has('blur') }" 
              @click="toggleIssueFilter('blur')"
            >🌫️ 画面模糊</button>
            <button 
              class="filter-opt-btn" 
              :class="{ active: filterIssues.has('normal') }" 
              @click="toggleIssueFilter('normal')"
            >🟢 正常无缺陷</button>
          </div>
        </div>

        <div class="filter-panel-footer">
          <button class="btn btn-secondary btn-sm" @click="resetFilters">重置筛选条件</button>
        </div>
      </div>
    </transition>

    <!-- 批量操作工具栏 -->
    <div class="batch-toolbar" v-if="hasSelection">
      <span class="batch-info">已选 <strong class="highlight">{{ selectedCount }}</strong> 张照片</span>
      <div class="batch-actions">
        <button class="btn btn-secondary" @click="clearSelection()">取消选择</button>
        <button class="btn btn-secondary" @click="selectAll(finalFilteredImages)">全选当前</button>
        <button class="btn btn-secondary btn-batch-pick" @click="handleBatchFlag('picked')">👍 保留</button>
        <button class="btn btn-secondary btn-batch-reject" @click="handleBatchFlag('rejected')">👎 废弃</button>
        <button class="btn btn-primary" @click="handleBatchApply">🎨 批量应用配方</button>
        <button class="btn btn-danger btn-batch-delete-physically" @click="handleBatchDeletePhysically">🔴 物理彻底删除</button>
      </div>
    </div>

    <!-- 批量处理进度条 -->
    <div class="ai-progress-bar" v-if="isProcessing">
      <div class="ai-progress-inner" :style="{ width: `${(progress.current / progress.total) * 100}%` }"></div>
      <span class="ai-progress-text">批量处理中: {{ progress.current }} / {{ progress.total }}</span>
    </div>

    <PhotoGrid
      :images="finalFilteredImages"
      :activeCategory="galleryStore.activeCategory"
      :selectedIds="selectedIds"
      @select="handleSelect"
      @toggle-select="toggleSelect"
      @tag="handleTag"
      @remove="handleRemove"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useGalleryStore } from '../stores/gallery';
import { useEditorStore } from '../stores/editor';
import { useRecipeStore } from '../stores/recipe';
import { useAIStore } from '../stores/ai';
import { useBatchProcess } from '../composables/useBatchProcess';
import Topbar from '../components/layout/Topbar.vue';
import EmptyState from '../components/gallery/EmptyState.vue';
import CategoryFilter from '../components/gallery/CategoryFilter.vue';
import PhotoGrid from '../components/gallery/PhotoGrid.vue';
import type { ImageFile } from '../types';

const router = useRouter();
const galleryStore = useGalleryStore();
const editorStore = useEditorStore();
const recipeStore = useRecipeStore();
const aiStore = useAIStore();
const batch = useBatchProcess();
const {
  selectedIds,
  isProcessing,
  progress,
  selectedCount,
  hasSelection,
  toggleSelect,
  selectAll,
  clearSelection
} = batch;

// ── 高级多维交叉筛选状态 ──
const filterRating = ref(-1); // -1: 不限, 0-5星
const filterFlag = ref('all'); // 'all', 'picked', 'rejected', 'none'
const filterIssues = ref<Set<string>>(new Set()); // 'overexposure', 'underexposure', 'blur', 'normal'
const showAdvancedFilter = ref(false);

const finalFilteredImages = computed(() => {
  let list = galleryStore.filteredImages;

  // 1. 星级评分过滤
  if (filterRating.value !== -1) {
    list = list.filter(img => (img.rating || 0) === filterRating.value);
  }

  // 2. 喜爱标记过滤
  if (filterFlag.value !== 'all') {
    list = list.filter(img => (img.flag || 'none') === filterFlag.value);
  }

  // 3. 质量缺陷交叉过滤（并集逻辑 OR）
  if (filterIssues.value.size > 0) {
    list = list.filter(img => {
      const issues = img.qualityIssues || [];
      
      // 特殊处理：正常无缺陷
      if (filterIssues.value.has('normal')) {
        if (issues.length === 0) return true;
      }

      // 其他缺陷筛选
      for (const issue of issues) {
        if (filterIssues.value.has(issue)) return true;
      }

      return false;
    });
  }

  return list;
});

function handleAITaggingClick() {
  const classifiedCount = galleryStore.images.filter(img => img.aiTag && img.aiTag !== '无法识别' && img.aiTag !== '未分类').length;
  
  if (classifiedCount > 0) {
    const choice = confirm(
      `🧠 AI 智能再次分类 🧠\n\n` +
      `系统检测到相册中已有 ${classifiedCount} 张照片完成了 AI 场景分类。\n` +
      `请选择分类模式：\n\n` +
      `【确定】重新扫描全量照片（覆盖所有已有分类标签）\n` +
      `【取消】仅补充识别其余未分类的照片`
    );
    if (choice) {
      // 重新分类全部照片
      galleryStore.runAITagging(true);
    } else {
      // 仅扫描增量
      galleryStore.runAITagging(false);
    }
  } else {
    // 之前没有任何分类过的图片，直接增量跑
    galleryStore.runAITagging(false);
  }
}

onMounted(async () => {
  await galleryStore.loadPhotos();
  await recipeStore.loadRecipes();
});

function toggleIssueFilter(issue: string) {
  const next = new Set(filterIssues.value);
  if (next.has(issue)) {
    next.delete(issue);
  } else {
    next.add(issue);
  }
  filterIssues.value = next;
}

function resetFilters() {
  filterRating.value = -1;
  filterFlag.value = 'all';
  filterIssues.value = new Set();
}

// 当底层的 images 列表变为空时（例如全部被删除），自动复位所有高级筛选状态，防止重新导入照片后发生“空白筛选Bug”
watch(() => galleryStore.images.length, (newLength) => {
  if (newLength === 0) {
    resetFilters();
    galleryStore.activeCategory = '全部';
  }
});

function handleSelect(img: ImageFile) {
  editorStore.openImage(img);
  router.push(`/editor/${img.id}`);
}

function handleTag(img: ImageFile) {
  const newTag = prompt(
    `手动编辑照片「${img.filename}」的分类标签：\n(可选: 风景、建筑、人物、动物、美食、室内、未分类)`,
    img.aiTag || ''
  );
  if (newTag !== null) {
    galleryStore.manualTag(img, newTag);
  }
}

function handleRemove(img: ImageFile) {
  if (confirm(`确定要从智绘相册中移除 "${img.filename}" 吗？\n(这不会删除您的磁盘原图)`)) {
    if (editorStore.currentImage?.id === img.id) {
      editorStore.closeImage();
    }
    galleryStore.removeImage(img);
  }
}

async function handleBatchFlag(flag: 'picked' | 'rejected') {
  const ids = Array.from(selectedIds.value);
  if (ids.length === 0) return;

  isProcessing.value = true;
  progress.value = { current: 0, total: ids.length };

  for (const id of ids) {
    await galleryStore.updateFlag(id, flag);
    progress.value.current++;
  }

  isProcessing.value = false;
  clearSelection();
  await galleryStore.loadPhotos();
}

async function handleBatchDeletePhysically() {
  const count = selectedCount.value;
  if (count === 0) return;

  const doubleConfirm = confirm(
    `⚠️⚠️⚠️ 警告：物理彻底删除操作 ⚠️⚠️⚠️\n\n` +
    `您即将从【磁盘中永久删除】选中的 ${count} 张照片源文件！\n` +
    `此操作不可逆，文件将被物理擦除，且无法从回收站找回！\n\n` +
    `同时，SQLite 数据库中与之关联的调色历史、人脸检测等所有元数据将被级联清空！\n\n` +
    `您确定要彻底永久物理删除这 ${count} 张照片吗？`
  );

  if (doubleConfirm) {
    const confirmAgain = confirm(
      `🔴 再次确认：您真的要彻底删除这 ${count} 张照片源文件吗？（此操作将无法撤销！）`
    );

    if (confirmAgain) {
      isProcessing.value = true;
      progress.value = { current: 0, total: 1 };

      const ids = Array.from(selectedIds.value);
      
      // 关闭正在编辑器中打开的被删除图片
      if (editorStore.currentImage && ids.includes(editorStore.currentImage.id)) {
        editorStore.closeImage();
      }

      await galleryStore.deleteSelectedPhotos(ids);

      isProcessing.value = false;
      clearSelection();
      alert(`🎉 已成功物理擦除 ${count} 张照片源文件，并级联清理数据库关联元数据！`);
    }
  }
}

async function handleBatchApply() {
  const recipeName = prompt('选择要批量应用的配方名称（可输入已有的配方名）:');
  if (!recipeName) return;

  // 查找已有配方
  const recipe = recipeStore.recipes.find(r => r.name === recipeName);
  if (recipe) {
    const filtersJson = JSON.parse(recipe.params_json);
    await batch.batchApplyRecipe(galleryStore.images, filtersJson, async (img, f) => {
      editorStore.openImage(img);
      Object.assign(editorStore.filters, f);
      await editorStore.saveMetadataToDB();
    });
    await galleryStore.loadPhotos();
    alert(`✅ 已批量应用配方「${recipeName}」到 ${selectedCount.value} 张照片`);
  } else {
    alert(`未找到配方「${recipeName}」，请先在工作台中创建配方`);
  }
}
</script>

<style scoped>
.gallery-view {
  flex: 1; overflow-y: auto; display: flex; flex-direction: column;
}

.filter-header-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-right: 32px;
}

.btn-advanced-toggle {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  padding: 8px 16px;
  border-radius: 99px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all var(--duration-normal);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  height: fit-content;
  margin-top: 14px;
}
.btn-advanced-toggle:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-primary);
  border-color: rgba(255, 255, 255, 0.15);
}
.btn-advanced-toggle.active {
  background: var(--accent-gradient);
  color: white;
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(168, 85, 247, 0.25);
}

/* 高级筛选抽屉面板 */
.advanced-filter-panel {
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 16px;
  margin: 10px 32px 20px 32px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: inset 0 1px 1px rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.3);
}
.filter-group {
  display: flex;
  align-items: center;
  gap: 16px;
}
.filter-label {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 600;
  width: 100px;
  flex-shrink: 0;
}
.filter-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.filter-opt-btn {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  font-weight: 500;
}
.filter-opt-btn:hover {
  background: rgba(255, 255, 255, 0.07);
  color: var(--text-primary);
  border-color: rgba(255,255,255,0.12);
}
.filter-opt-btn.active {
  background: rgba(168, 85, 247, 0.2);
  border-color: rgba(168, 85, 247, 0.4);
  color: #d8b4fe;
  font-weight: 600;
  box-shadow: 0 0 8px rgba(168, 85, 247, 0.15);
}
.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid rgba(255,255,255,0.05);
  padding-top: 12px;
}
.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
  border-radius: 6px;
}

/* 高级筛选抽屉过渡动画 */
.drawer-enter-active, .drawer-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  max-height: 300px;
  opacity: 1;
  overflow: hidden;
}
.drawer-enter-from, .drawer-leave-to {
  max-height: 0;
  opacity: 0;
  padding-top: 0;
  padding-bottom: 0;
  margin-top: 0;
  margin-bottom: 0;
  border-color: transparent;
}

.ai-progress-bar {
  height: 32px; background: rgba(168,85,247,0.05);
  border-bottom: 1px solid rgba(168,85,247,0.2);
  position: relative; overflow: hidden;
  display: flex; align-items: center; padding: 0 var(--space-6);
}
.ai-progress-inner {
  position: absolute; left: 0; top: 0; bottom: 0;
  background: linear-gradient(90deg, #6366f1, #a855f7, #6366f1);
  background-size: 200% 100%;
  animation: progressGlow 2s linear infinite;
  opacity: 0.25; transition: width 0.3s ease;
}
.ai-progress-text {
  font-size: 11px; color: #c084fc; font-weight: bold;
  z-index: 2; letter-spacing: 0.5px;
}

/* 高级悬浮磨砂玻璃多选工具栏 */
.batch-toolbar {
  position: fixed;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  background: rgba(15, 23, 42, 0.85);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(168, 85, 247, 0.25);
  padding: 10px 24px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  gap: 20px;
  box-shadow: 
    0 20px 25px -5px rgba(0, 0, 0, 0.5), 
    0 10px 10px -5px rgba(0, 0, 0, 0.5),
    inset 0 1px 1px rgba(255, 255, 255, 0.15);
  animation: slideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes slideUp {
  from {
    transform: translate(-50%, 40px);
    opacity: 0;
  }
  to {
    transform: translate(-50%, 0);
    opacity: 1;
  }
}

.batch-info {
  font-size: 13px;
  color: #e5e7eb;
  font-weight: 500;
  letter-spacing: 0.5px;
  white-space: nowrap;
}

.batch-info .highlight {
  color: #c084fc;
  font-weight: bold;
  font-size: 15px;
  margin: 0 2px;
  text-shadow: 0 0 10px rgba(168, 85, 247, 0.5);
}

.batch-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 批量保留/废弃与彻底物理删除霓虹设计 */
.btn-batch-pick:hover {
  background: rgba(16, 185, 129, 0.15) !important;
  border-color: rgba(16, 185, 129, 0.35) !important;
  color: #34d399 !important;
}
.btn-batch-reject:hover {
  background: rgba(239, 68, 68, 0.15) !important;
  border-color: rgba(239, 68, 68, 0.35) !important;
  color: #fca5a5 !important;
}
.btn-batch-delete-physically {
  background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%) !important;
  border: none !important;
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
  color: white !important;
  font-weight: bold;
  transition: all 0.25s ease !important;
}
.btn-batch-delete-physically:hover {
  transform: scale(1.03);
  box-shadow: 0 6px 16px rgba(239, 68, 68, 0.55);
  background: linear-gradient(135deg, #f87171 0%, #dc2626 100%) !important;
}

.ai-progress-bar {
  margin-bottom: 8px;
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
}
</style>
