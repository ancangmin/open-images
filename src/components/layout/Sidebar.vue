<template>
  <aside class="sidebar glassmorphism">
    <div class="logo">
      <span class="logo-icon">🎨</span>
      <span class="logo-text">智绘</span>
      <span class="logo-badge">AI Studio</span>
    </div>

    <ul class="nav">
      <li :class="{ active: isActive('gallery') }" @click="$router.push('/gallery')">
        <span class="nav-icon">📸</span>
        <span class="nav-label">本地相册</span>
      </li>
      <li :class="{ active: isActive('editor') }" @click="handleEditorNav">
        <span class="nav-icon">✨</span>
        <span class="nav-label">编辑工作台</span>
      </li>
      <li :class="{ active: isActive('rating') }" @click="$router.push('/rating')">
        <span class="nav-icon">⭐</span>
        <span class="nav-label">智能评级挑选</span>
      </li>
      <li :class="{ active: isActive('models') }" @click="$router.push('/models')">
        <span class="nav-icon">🧠</span>
        <span class="nav-label">AI 模型管理</span>
      </li>
    </ul>

    <!-- 配方列表 -->
    <div class="recipes-section">
      <div class="recipes-header">
        <span class="section-title">我的配方预设</span>
        <span class="recipe-count">{{ recipeStore.recipes.length }}</span>
      </div>

      <div class="empty-recipes" v-if="recipeStore.recipes.length === 0">
        <p>暂无配方，可在工作台中保存预设</p>
      </div>

      <ul class="recipe-list" v-else>
        <li
          v-for="r in recipeStore.recipes"
          :key="r.id"
          @click="applyRecipe(r)"
        >
          <span class="recipe-tag">🎨</span>
          <span class="recipe-name" :title="r.name">{{ r.name }}</span>
          <button class="btn-delete-recipe" @click.stop="handleDelete(r.id)" title="删除配方">✕</button>
        </li>
      </ul>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { useRecipeStore } from '../../stores/recipe';
import { useEditorStore } from '../../stores/editor';
import { useGalleryStore } from '../../stores/gallery';
import type { RecipeRecord } from '../../utils/db';

const route = useRoute();
const router = useRouter();
const recipeStore = useRecipeStore();
const editorStore = useEditorStore();
const galleryStore = useGalleryStore();

function isActive(name: string) {
  return route.name === name;
}

function handleEditorNav() {
  const img = editorStore.currentImage || galleryStore.images[0];
  if (img) {
    router.push(`/editor/${img.id}`);
  } else {
    router.push('/editor');
  }
}

function applyRecipe(r: RecipeRecord) {
  try {
    const parsed = JSON.parse(r.params_json);
    Object.assign(editorStore.filters, parsed);
  } catch { /* ignore invalid JSON */ }
}

function handleDelete(id: number) {
  if (confirm("确定要删除该配方预设吗？")) {
    recipeStore.removeRecipe(id);
  }
}
</script>

<style scoped>
.sidebar {
  width: 280px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  z-index: 10;
}

.logo { padding: 32px 24px; display: flex; align-items: center; gap: 12px; }
.logo-icon { font-size: 26px; filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.5)); }
.logo-text {
  font-size: 22px; font-weight: 800;
  background: var(--accent-gradient);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  letter-spacing: 2px;
}
.logo-badge {
  font-size: 9px; background: rgba(255,255,255,0.06);
  padding: 2px 6px; border-radius: 4px;
  color: var(--text-disabled); font-weight: bold;
}

.nav { list-style: none; padding: 0 16px; margin: 0; }
.nav li {
  display: flex; align-items: center; gap: 14px;
  padding: 14px 20px; margin-bottom: 10px;
  border-radius: var(--radius-lg); cursor: pointer;
  color: var(--text-secondary); font-weight: 500;
  transition: all var(--duration-slow) var(--easing-standard);
  border: 1px solid transparent;
}
.nav li:hover { background: rgba(255,255,255,0.03); color: var(--text-primary); transform: translateX(4px); }
.nav li.active {
  background: var(--accent-subtle); color: var(--text-primary);
  border-color: rgba(99, 102, 241, 0.25);
  box-shadow: 0 4px 15px rgba(99, 102, 241, 0.1);
}
.nav-icon { font-size: 18px; }
.nav-label { font-size: 15px; }

.recipes-section {
  margin-top: 32px; padding: 0 20px;
  flex: 1; overflow-y: auto; display: flex; flex-direction: column;
}
.recipes-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 16px; padding: 0 4px;
}
.recipe-count {
  font-size: 10px; background: var(--accent-gradient); color: white;
  padding: 2px 8px; border-radius: 99px; font-weight: bold;
}
.empty-recipes {
  color: var(--text-disabled); font-size: 12px; text-align: center;
  padding: 24px 0; border: 1px dashed rgba(255,255,255,0.04); border-radius: var(--radius-lg);
}
.recipe-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
.recipe-list li {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 14px; font-size: 13px; color: var(--text-secondary);
  cursor: pointer; background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.03); border-radius: var(--radius-md);
  transition: all var(--duration-normal);
}
.recipe-list li:hover {
  background: rgba(255,255,255,0.05); color: var(--text-primary);
  border-color: rgba(168,85,247,0.2); transform: translateY(-2px);
}
.recipe-name { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.btn-delete-recipe {
  background: transparent; border: none; color: var(--text-disabled);
  cursor: pointer; padding: 4px; font-size: 11px; transition: color 0.2s;
}
.btn-delete-recipe:hover { color: #ef4444; }
</style>
