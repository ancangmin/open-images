// ============================================
// 智绘 (ZhiHui) — 画廊状态管理
// ============================================
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { readDir } from '@tauri-apps/plugin-fs';
import type { ImageFile } from '../types';
import {
  getPhotosFromDB,
  savePhotoToDB,
  deletePhotoFromDB,
  savePhotoTagToDB,
  updatePhotoRatingInDB,
  updatePhotoFlagInDB,
  updatePhotoDiagnosticsInDB,
} from '../utils/db';
import { classifyImage } from '../utils/ai';
import { DIAGNOSTICS } from '../utils/constants';

export const useGalleryStore = defineStore('gallery', () => {
  const images = ref<ImageFile[]>([]);
  const currentPath = ref('');
  const activeCategory = ref('全部');
  const isAITagging = ref(false);
  const aiProgress = ref({ current: 0, total: 0 });

  const categories = ['全部', '风景', '建筑', '人物', '动物', '美食', '室内', '未分类'] as const;

  const filteredImages = computed(() => {
    if (activeCategory.value === '全部') return images.value;
    if (activeCategory.value === '未分类')
      return images.value.filter(img => !img.aiTag || img.aiTag === '无法识别' || img.aiTag === '未分类');
    return images.value.filter(img => img.aiTag === activeCategory.value);
  });

  function getCategoryCount(cat: string): number {
    if (cat === '全部') return images.value.length;
    if (cat === '未分类')
      return images.value.filter(img => !img.aiTag || img.aiTag === '无法识别' || img.aiTag === '未分类').length;
    return images.value.filter(img => img.aiTag === cat).length;
  }

  async function loadPhotos() {
    try {
      const photos = await getPhotosFromDB();
      images.value = photos.map(p => {
        let qualityIssues: string[] = [];
        if (p.quality_issues) {
          try {
            qualityIssues = JSON.parse(p.quality_issues);
          } catch {
            qualityIssues = [];
          }
        }

        return {
          ...p,
          src: convertFileSrc(p.path),
          rating: p.rating ?? 0,
          flag: p.flag ?? 'none',
          qualityIssues,
          diagnosticStatus: p.diagnostic_status ?? 'pending'
        };
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      alert(`🚨 载入照片库失败: ${msg}`);
    }
  }

  async function importFolder() {
    try {
      console.log("Starting import folder selector...");
      const selected = await open({ directory: true, multiple: false });
      if (!selected) {
        console.log("Import cancelled by user");
        return;
      }
      const folderPath = Array.isArray(selected) ? selected[0] : selected;
      currentPath.value = folderPath;
      
      console.log(`Reading directory: ${folderPath}`);
      const entries = await readDir(folderPath);
      console.log(`Directory entries count: ${entries.length}`);
      
      const validExt = ['.jpg', '.jpeg', '.png', '.webp'];
      let count = 0;
      for (const entry of entries) {
        if (entry.isFile && validExt.some(ext => entry.name?.toLowerCase().endsWith(ext))) {
          const fullPath = `${folderPath}/${entry.name}`;
          await savePhotoToDB(fullPath, entry.name || 'unknown');
          count++;
        }
      }
      
      alert(`🎉 成功导入了 ${count} 张照片！`);
      await loadPhotos();
      
      // 导入完成后自动在后台并发运行相册质量缺陷诊断评估
      runAutoDiagnostics();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      alert(`🚨 导入文件夹时出错！\n错误信息: ${msg}\n错误详情: ${JSON.stringify(err)}`);
      console.error("Import error:", err);
    }
  }

  async function removeImage(img: ImageFile) {
    await deletePhotoFromDB(img.id);
    await loadPhotos();
  }

  async function runAITagging(forceAll = false) {
    const targetPhotos = forceAll 
      ? images.value 
      : images.value.filter(img => !img.aiTag || img.aiTag === '无法识别');

    if (targetPhotos.length === 0) return;
    isAITagging.value = true;
    aiProgress.value = { current: 0, total: targetPhotos.length };
    for (const img of targetPhotos) {
      try {
        const result = await classifyImage(img.src);
        await savePhotoTagToDB(img.id, result.label, result.confidence);
        img.aiTag = result.label;
        img.confidence = result.confidence;
      } catch {
        await savePhotoTagToDB(img.id, '无法识别', 0);
        img.aiTag = '无法识别';
      }
      aiProgress.value.current++;
    }
    isAITagging.value = false;
    await loadPhotos();
  }

  async function manualTag(img: ImageFile, tag: string) {
    const cleanTag = tag.trim() || '未分类';
    await savePhotoTagToDB(img.id, cleanTag, 1.0);
    await loadPhotos();
  }

  // ── 新增：照片智能评估诊断、打星评级与物理批量擦除 ──

  async function updateRating(id: number, rating: number) {
    try {
      await updatePhotoRatingInDB(id, rating);
      const img = images.value.find(i => i.id === id);
      if (img) img.rating = rating;
    } catch (err) {
      console.error('Failed to update rating:', err);
    }
  }

  async function updateFlag(id: number, flag: 'picked' | 'rejected' | 'none') {
    try {
      await updatePhotoFlagInDB(id, flag);
      const img = images.value.find(i => i.id === id);
      if (img) img.flag = flag;
    } catch (err) {
      console.error('Failed to update flag:', err);
    }
  }

  async function deleteSelectedPhotos(ids: number[]) {
    let successCount = 0;
    let failCount = 0;
    const errors: string[] = [];

    for (const id of ids) {
      const img = images.value.find(i => i.id === id);
      if (!img) continue;

      try {
        // 1. 先删除数据库记录（级联清除 tags/edit_history），DB 回滚比文件回滚安全
        await deletePhotoFromDB(id);
      } catch (dbErr: unknown) {
        failCount++;
        errors.push(`${img.filename}: 数据库删除失败`);
        console.error(`Failed to delete DB record for ${img.path}:`, dbErr);
        continue; // DB 删除失败则跳过物理删除，避免孤立文件
      }

      try {
        // 2. 再物理删除磁盘文件
        await invoke('delete_photo_file', { path: img.path });
        successCount++;
      } catch (fsErr: unknown) {
        // 物理删除失败时 DB 已删，记录错误但不回滚（下次导入会重新入库）
        const msg = fsErr instanceof Error ? fsErr.message : String(fsErr);
        errors.push(`${img.filename}: 磁盘文件删除失败 (${msg})`);
        console.error(`Failed to physically delete file at ${img.path}:`, fsErr);
      }
    }

    // 3. 重新拉取最新的相册数据
    await loadPhotos();

    if (failCount > 0 || errors.length > 0) {
      const summary = [`已物理擦除 ${successCount} 张`];
      if (errors.length > 0) summary.push(`${errors.length} 个问题: ${errors.slice(0, 3).join('; ')}`);
      alert(`🚨 批量物理删除提醒: ${summary.join('，')}`);
    }
  }

  async function runDiagnostics(img: ImageFile) {
    return new Promise<void>((resolve) => {
      const image = new Image();
      const canvas = document.createElement('canvas');
      image.crossOrigin = 'Anonymous';

      const cleanup = () => {
        image.src = '';
        canvas.width = 0;
        canvas.height = 0;
      };

      image.onload = async () => {
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            cleanup();
            resolve();
            return;
          }

          const maxSide = DIAGNOSTICS.ANALYSIS_MAX_SIDE;
          const scale = Math.min(maxSide / image.width, maxSide / image.height, 1.0);
          canvas.width = image.width * scale;
          canvas.height = image.height * scale;
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imgData.data;
          const totalPixels = canvas.width * canvas.height;

          let overexposedCount = 0;
          let underexposedCount = 0;

          // 1. 曝光分析 (过曝/欠曝)
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const y = 0.299 * r + 0.587 * g + 0.114 * b;

            if (y >= DIAGNOSTICS.OVEREXPOSURE_Y_THRESHOLD) overexposedCount++;
            else if (y <= DIAGNOSTICS.UNDEREXPOSURE_Y_THRESHOLD) underexposedCount++;
          }

          const issues: string[] = [];
          const overRatio = overexposedCount / totalPixels;
          const underRatio = underexposedCount / totalPixels;

          if (overRatio >= DIAGNOSTICS.OVEREXPOSURE_RATIO) issues.push('overexposure');
          if (underRatio >= DIAGNOSTICS.UNDEREXPOSURE_RATIO) issues.push('underexposure');

          // 2. 拉普拉斯算子检测模糊度
          const w = canvas.width;
          const h = canvas.height;
          const gray = new Uint8Array(w * h);

          for (let i = 0; i < totalPixels; i++) {
            const idx = i * 4;
            gray[i] = Math.round(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
          }

          let lapSum = 0;
          const lapDelta = new Float32Array(w * h);
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const idx = y * w + x;
              const val =
                -4 * gray[idx] +
                gray[idx - 1] + gray[idx + 1] +
                gray[idx - w] + gray[idx + w];
              lapDelta[idx] = val;
              lapSum += val;
            }
          }

          const lapMean = lapSum / ((w - 2) * (h - 2));
          let lapVarSum = 0;
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const idx = y * w + x;
              const diff = lapDelta[idx] - lapMean;
              lapVarSum += diff * diff;
            }
          }
          const lapVariance = lapVarSum / ((w - 2) * (h - 2));

          if (lapVariance <= DIAGNOSTICS.BLUR_LAPLACIAN_VARIANCE) {
            issues.push('blur');
          }

          // 3. 写入数据库
          try {
            await updatePhotoDiagnosticsInDB(img.id, 'completed', JSON.stringify(issues));
            img.qualityIssues = issues;
            img.diagnosticStatus = 'completed';
          } catch (dbErr) {
            console.error('Failed to save diagnostics in SQLite:', dbErr);
          }
        } finally {
          cleanup();
        }
        resolve();
      };
      image.onerror = async () => {
        try {
          await updatePhotoDiagnosticsInDB(img.id, 'failed', '[]');
          img.diagnosticStatus = 'failed';
        } catch { /* 诊断保存失败不影响流程 */ }
        cleanup();
        resolve();
      };
      image.src = img.src;
    });
  }

  async function runAutoDiagnostics() {
    const pendingPhotos = images.value.filter(img => img.diagnosticStatus === 'pending');
    if (pendingPhotos.length === 0) return;

    for (const img of pendingPhotos) {
      await runDiagnostics(img);
    }
  }

  async function runAutoEvaluate(
    img: ImageFile,
    onStep?: (step: 'diagnostics' | 'tagging' | 'evaluating' | 'saving') => void
  ) {
    // 1. 自动诊断（如果未诊断）
    if (img.diagnosticStatus !== 'completed') {
      onStep?.('diagnostics');
      await runDiagnostics(img);
    }

    // 2. 自动补充 AI 分类标签（如果未分类）
    if (!img.aiTag || img.aiTag === '无法识别' || img.aiTag === '未分类') {
      onStep?.('tagging');
      try {
        const result = await classifyImage(img.src);
        await savePhotoTagToDB(img.id, result.label, result.confidence);
        img.aiTag = result.label;
        img.confidence = result.confidence;
      } catch (err) {
        console.error(`AI tag failed for ${img.filename}:`, err);
      }
    }

    // 3. 执行评估与打分挑选逻辑
    onStep?.('evaluating');
    const issues = img.qualityIssues || [];
    const hasDefects = issues.includes('blur') || issues.includes('overexposure') || issues.includes('underexposure');

    let star = 3;
    let flag: 'picked' | 'rejected' | 'none' = 'none';

    if (hasDefects) {
      star = 1;
      flag = 'rejected';
    } else {
      const confidence = img.confidence || 0.85;
      if (confidence >= 0.95) {
        star = 5;
        flag = 'picked';
      } else if (confidence >= 0.90) {
        star = 4;
        flag = 'picked';
      } else {
        star = 3;
        flag = 'none';
      }
    }

    // 4. 保存到 SQLite 与 Pinia
    onStep?.('saving');
    await updateRating(img.id, star);
    await updateFlag(img.id, flag);

    return { star, flag };
  }

  return {
    images, currentPath, activeCategory, isAITagging, aiProgress,
    categories, filteredImages,
    getCategoryCount, loadPhotos, importFolder, removeImage, runAITagging, manualTag,
    updateRating, updateFlag, deleteSelectedPhotos, runDiagnostics, runAutoDiagnostics,
    runAutoEvaluate,
  };
});
