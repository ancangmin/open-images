import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';

const TARGET_DIR = 'D:\\桌面整理\\整理_项目\\flxt\\cs';
const CONCURRENCY_LIMIT = 15;
const TOTAL_IMAGES = 1000;
const IMAGE_WIDTH = 800;
const IMAGE_HEIGHT = 600;

// 确保目录存在
if (!fs.existsSync(TARGET_DIR)) {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
}

// 辅助函数：格式化数字为 4 位，如 0001
function padZero(num, size = 4) {
  let s = num + "";
  while (s.length < size) s = "0" + s;
  return s;
}

// 带重试的单张图片下载
async function downloadImage(url, destPath, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) }); // 15秒超时
      if (!res.ok) throw new Error(`HTTP status ${res.status}`);
      
      const fileStream = fs.createWriteStream(destPath);
      await finished(Readable.fromWeb(res.body).pipe(fileStream));
      return true;
    } catch (err) {
      if (i === retries - 1) {
        throw new Error(`下载失败 (已重试 ${retries} 次): ${err.message}`);
      }
      // 等待 1 秒后重试
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

async function main() {
  console.log(`=========================================`);
  console.log(` 开始获取图片元数据 (目标: ${TOTAL_IMAGES} 张)...`);
  console.log(`=========================================`);
  
  const imageList = [];
  let page = 1;
  
  // 循环获取元数据，直到拿到足够数量
  while (imageList.length < TOTAL_IMAGES) {
    const limit = Math.min(100, TOTAL_IMAGES - imageList.length);
    const listUrl = `https://picsum.photos/v2/list?page=${page}&limit=${limit}`;
    try {
      const res = await fetch(listUrl);
      if (!res.ok) throw new Error(`获取元数据失败: HTTP ${res.status}`);
      const data = await res.json();
      if (data.length === 0) break;
      imageList.push(...data);
      page++;
    } catch (err) {
      console.error(`拉取第 ${page} 页元数据时出错: ${err.message}`);
      console.log('将在 2 秒后重试...');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  console.log(`元数据获取成功，共计 ${imageList.length} 张图片信息。`);
  console.log(`目标存储路径: ${TARGET_DIR}`);
  console.log(`并发限制数: ${CONCURRENCY_LIMIT}`);
  console.log(`-----------------------------------------`);

  let completedCount = 0;
  let failedCount = 0;

  // 构造下载任务
  const downloadTasks = imageList.map((img, index) => {
    // 根据 ID 构建 800x600 格式的图片链接
    const downloadUrl = `https://picsum.photos/id/${img.id}/${IMAGE_WIDTH}/${IMAGE_HEIGHT}`;
    const filename = `image_${padZero(index + 1)}.jpg`;
    const destPath = path.join(TARGET_DIR, filename);

    return async () => {
      try {
        await downloadImage(downloadUrl, destPath);
        completedCount++;
        const percent = ((completedCount / TOTAL_IMAGES) * 100).toFixed(1);
        console.log(`[${percent}%] [${completedCount}/${TOTAL_IMAGES}] 成功下载: ${filename}`);
      } catch (err) {
        failedCount++;
        console.error(`[失败] 图片下载出错 (${filename}): ${err.message}`);
      }
    };
  });

  // 并发池控制
  const executing = new Set();
  for (const task of downloadTasks) {
    const p = task().then(() => executing.delete(p));
    executing.add(p);
    if (executing.size >= CONCURRENCY_LIMIT) {
      await Promise.race(executing);
    }
  }
  // 等待最后一批完成
  await Promise.all(executing);

  console.log(`=========================================`);
  console.log(` 下载结束！统计结果:`);
  console.log(`   - 成功: ${completedCount} 张`);
  console.log(`   - 失败: ${failedCount} 张`);
  console.log(`=========================================`);
}

main().catch(err => {
  console.error('全局捕获异常:', err);
});
