// ============================================
// 智绘 (ZhiHui) — 配方状态管理
// ============================================
import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { RecipeRecord } from '../utils/db';
import { getRecipesFromDB, saveRecipeToDB, deleteRecipeFromDB } from '../utils/db';

export const useRecipeStore = defineStore('recipe', () => {
  const recipes = ref<RecipeRecord[]>([]);

  async function loadRecipes() {
    recipes.value = await getRecipesFromDB();
  }

  async function saveRecipe(name: string, paramsJson: string) {
    await saveRecipeToDB(name, paramsJson);
    await loadRecipes();
  }

  async function removeRecipe(id: number) {
    await deleteRecipeFromDB(id);
    await loadRecipes();
  }

  return { recipes, loadRecipes, saveRecipe, removeRecipe };
});
