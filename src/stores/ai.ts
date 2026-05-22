// ============================================
// 智绘 (ZhiHui) — AI引擎状态管理
// ============================================
import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useAIStore = defineStore('ai', () => {
  const isModelLoaded = ref(false);
  const modelLoadFailed = ref(false);
  const isSimulationMode = ref(true); // 默认为模拟模式，直到真实模型加载成功
  const inferenceCount = ref(0);

  function setModelStatus(loaded: boolean, failed: boolean = false) {
    isModelLoaded.value = loaded;
    modelLoadFailed.value = failed;
    isSimulationMode.value = !loaded;
  }

  function incrementInference() {
    inferenceCount.value++;
  }

  return { isModelLoaded, modelLoadFailed, isSimulationMode, inferenceCount, setModelStatus, incrementInference };
});
