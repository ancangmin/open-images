<template>
  <div class="photo-item" :class="{ selected: isSelected, 'is-rejected': img.flag === 'rejected' }">
    <!-- 批量选择复选框 -->
    <div class="select-check" @click.stop="$emit('toggle', img.id)">
      <span v-if="isSelected" class="check-mark">✓</span>
    </div>

    <!-- 左上角质量缺陷徽标（垂直排布在复选框下方） -->
    <div class="quality-badges" v-if="img.qualityIssues && img.qualityIssues.length > 0">
      <span 
        v-for="issue in img.qualityIssues" 
        :key="issue" 
        class="quality-badge" 
        :class="issue"
        :title="getIssueTooltip(issue)"
      >
        {{ getIssueLabel(issue) }}
      </span>
    </div>

    <!-- 右上角状态徽标 -->
    <div class="status-badges">
      <div class="edited-badge" v-if="img.is_edited" title="已进行调色重构">✨</div>
      <div class="flag-badge picked" v-if="img.flag === 'picked'" title="已标记为保留">👍</div>
      <div class="flag-badge rejected" v-if="img.flag === 'rejected'" title="已标记为废弃">👎</div>
    </div>

    <div class="img-wrapper" @click="isSelected ? $emit('toggle', img.id) : $emit('select', img)">
      <img :src="img.src" :alt="img.filename" loading="lazy" />
    </div>

    <div class="photo-overlay">
      <div class="photo-actions">
        <button class="btn-card btn-card-ai" @click.stop="$emit('tag', img)" title="手动修改分类">🏷️</button>
        <button 
          class="btn-card btn-card-pick" 
          :class="{ active: img.flag === 'picked' }"
          @click.stop="toggleFlag('picked')" 
          title="标记为保留 (Pick)"
        >
          👍
        </button>
        <button 
          class="btn-card btn-card-reject" 
          :class="{ active: img.flag === 'rejected' }"
          @click.stop="toggleFlag('rejected')" 
          title="标记为废弃 (Reject)"
        >
          👎
        </button>
        <button class="btn-card btn-card-delete" @click.stop="$emit('remove', img)" title="从相册移出">🗑️</button>
      </div>

      <div class="photo-info">
        <p class="photo-name">{{ img.filename }}</p>
        <div class="photo-tags-row">
          <span class="photo-tag-badge" v-if="img.aiTag">
            🧠 {{ img.aiTag }}
            <span class="conf" v-if="img.confidence && img.confidence < 1">
              ({{ (img.confidence * 100).toFixed(0) }}%)
            </span>
          </span>
          <span class="photo-tag-badge unclassified" v-else>未分类</span>
        </div>

        <!-- 0-5 星发光评级条 -->
        <div class="rating-container" @click.stop>
          <div class="star-rating">
            <span 
              v-for="star in 5" 
              :key="star" 
              class="star"
              :class="{ active: star <= (hoverRating || img.rating || 0) }"
              @mouseenter="hoverRating = star"
              @mouseleave="hoverRating = 0"
              @click="setRating(star)"
              :title="`评级 ${star} 星`"
            >
              ★
            </span>
          </div>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { ImageFile } from '../../types';
import { useGalleryStore } from '../../stores/gallery';

const props = defineProps<{
  img: ImageFile;
  isSelected?: boolean;
}>();

defineEmits<{
  select: [img: ImageFile];
  toggle: [id: number];
  tag: [img: ImageFile];
  remove: [img: ImageFile];
}>();

const galleryStore = useGalleryStore();
const hoverRating = ref(0);

function getIssueLabel(issue: string) {
  if (issue === 'overexposure') return '⚠️ 过曝';
  if (issue === 'underexposure') return '🌑 欠曝';
  if (issue === 'blur') return '🌫️ 模糊';
  return issue;
}

function getIssueTooltip(issue: string) {
  if (issue === 'overexposure') return '高光亮度溢出像素占比 >= 12%';
  if (issue === 'underexposure') return '暗部死暗像素占比 >= 30%';
  if (issue === 'blur') return '边缘高频拉普拉斯方差 <= 80 (虚焦或手抖)';
  return '';
}

async function toggleFlag(target: 'picked' | 'rejected') {
  const current = props.img.flag || 'none';
  const next = current === target ? 'none' : target;
  await galleryStore.updateFlag(props.img.id, next);
}

async function setRating(star: number) {
  const current = props.img.rating || 0;
  // 如果再次点击当前的最高星级，则清零（星级清零机制）
  const next = current === star ? 0 : star;
  await galleryStore.updateRating(props.img.id, next);
}
</script>

<style scoped>
.photo-item {
  aspect-ratio: 1; border-radius: 14px; overflow: hidden;
  background: #141418; border: 1px solid rgba(255,255,255,0.03);
  box-shadow: 0 8px 24px rgba(0,0,0,0.2);
  transition: all var(--duration-normal) var(--easing-standard);
  cursor: pointer; position: relative;
}
.photo-item:hover {
  transform: translateY(-5px) scale(1.02);
  border-color: rgba(168,85,247,0.35);
  box-shadow: 0 12px 32px rgba(168,85,247,0.15);
}
.photo-item.selected {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 2px var(--accent-subtle), 0 8px 24px rgba(0,0,0,0.2);
}
.photo-item.is-rejected {
  opacity: 0.45;
  filter: grayscale(0.2);
}
.photo-item.is-rejected:hover {
  opacity: 0.85;
  filter: none;
}

.select-check {
  position: absolute; top: 8px; left: 8px; z-index: 10;
  width: 20px; height: 20px; border-radius: 4px;
  border: 2px solid rgba(255,255,255,0.3); background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all var(--duration-fast);
}
.select-check:hover { border-color: var(--accent-primary); }
.check-mark { color: white; font-size: 13px; font-weight: bold; }
.photo-item.selected .select-check {
  background: var(--accent-primary); border-color: var(--accent-primary);
}

/* 左上角诊断徽标 */
.quality-badges {
  position: absolute; top: 34px; left: 8px; z-index: 10;
  display: flex; flex-direction: column; gap: 4px;
}
.quality-badge {
  font-size: 10px; font-weight: bold; padding: 2px 6px; border-radius: 4px;
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.2); color: #fca5a5;
  box-shadow: 0 2px 6px rgba(239, 68, 68, 0.15);
  animation: badgePulse 2s infinite ease-in-out;
  white-space: nowrap;
}
@keyframes badgePulse {
  0%, 100% { transform: scale(1); opacity: 0.9; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.15); }
  50% { transform: scale(1.03); opacity: 1; box-shadow: 0 2px 8px rgba(239, 68, 68, 0.35); }
}

/* 右上角状态徽标组 */
.status-badges {
  position: absolute; top: 8px; right: 8px; z-index: 10;
  display: flex; gap: 4px; align-items: center;
}
.edited-badge, .flag-badge {
  width: 22px; height: 22px; border-radius: 50%; font-size: 11px;
  display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  box-shadow: 0 2px 8px rgba(0,0,0,0.35);
}
.edited-badge {
  background: rgba(16,185,129,0.85); color: white;
}
.flag-badge.picked {
  background: rgba(16, 185, 129, 0.85); color: white;
  border: 1px solid rgba(16, 185, 129, 0.4);
}
.flag-badge.rejected {
  background: rgba(239, 68, 68, 0.85); color: white;
  border: 1px solid rgba(239, 68, 68, 0.4);
}

.img-wrapper { width: 100%; height: 100%; position: relative; }
.img-wrapper img {
  width: 100%; height: 100%; object-fit: cover;
  transition: transform 0.5s ease;
}
.photo-item:hover img { transform: scale(1.06); }

/* Overlay 精美玻璃态遮罩 */
.photo-overlay {
  position: absolute; left: 0; right: 0; bottom: 0;
  background: linear-gradient(to top, rgba(15,23,42,0.95) 0%, rgba(15,23,42,0.6) 60%, transparent 100%);
  padding: 16px; display: flex; flex-direction: column; justify-content: flex-end;
  opacity: 0; height: 75%; transition: opacity var(--duration-normal);
  z-index: 8;
}
.photo-item:hover .photo-overlay { opacity: 1; }

.photo-actions { position: absolute; top: 10px; left: 10px; display: flex; gap: 6px; }
.btn-card {
  background: rgba(15,23,42,0.7); border: 1px solid rgba(255,255,255,0.08);
  color: white; width: 28px; height: 28px; border-radius: 8px;
  font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  transition: all 0.2s ease-in-out;
}
.btn-card-ai:hover { background: rgba(168,85,247,0.8); border-color: rgba(168,85,247,0.4); }
.btn-card-delete:hover { background: rgba(239,68,68,0.8); border-color: rgba(239,68,68,0.4); }

.btn-card-pick:hover, .btn-card-pick.active {
  background: rgba(16, 185, 129, 0.8) !important;
  border-color: rgba(16, 185, 129, 0.5) !important;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.4);
}
.btn-card-reject:hover, .btn-card-reject.active {
  background: rgba(239, 68, 68, 0.8) !important;
  border-color: rgba(239, 68, 68, 0.5) !important;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.4);
}

.photo-name {
  font-size: 13px; font-weight: 600; color: white;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0 0 8px;
}
.photo-tags-row { display: flex; flex-wrap: wrap; gap: 4px; }
.photo-tag-badge {
  font-size: 10px; background: rgba(168,85,247,0.15); color: #d8b4fe;
  border: 1px solid rgba(168,85,247,0.25); padding: 2px 8px;
  border-radius: 4px; font-weight: bold; backdrop-filter: blur(4px);
}
.photo-tag-badge .conf { opacity: 0.7; font-weight: normal; }
.photo-tag-badge.unclassified {
  background: rgba(255,255,255,0.04); color: var(--text-disabled);
  border: 1px solid rgba(255,255,255,0.06);
}

/* 0-5 星发光评级条 */
.rating-container {
  margin-top: 10px;
  display: flex;
  justify-content: center;
}
.star-rating {
  display: flex;
  gap: 6px;
}
.star {
  font-size: 18px;
  color: rgba(255, 255, 255, 0.15);
  cursor: pointer;
  transition: all 0.15s ease-in-out;
  text-shadow: 0 1px 2px rgba(0,0,0,0.5);
  user-select: none;
}
.star:hover {
  transform: scale(1.25);
}
.star.active {
  color: #fbbf24;
  text-shadow: 0 0 8px rgba(251, 191, 36, 0.7);
}
</style>
