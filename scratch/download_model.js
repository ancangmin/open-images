const fs = require('fs');
const path = require('path');
const https = require('https');

const targetDir = path.join(__dirname, '../public/models');
const targetPath = path.join(targetDir, 'mobilenet.onnx');

// 轮询高可用源列表（国内/国外镜像兜底）
const urls = [
  'https://hf-mirror.com/webml/models-moved/resolve/main/mobilenetv2-12.onnx',
  'https://mirror.ghproxy.com/https://github.com/onnx/models/raw/main/validated/vision/classification/mobilenet/model/mobilenetv2-12.onnx',
  'https://huggingface.co/webml/models-moved/resolve/main/mobilenetv2-12.onnx'
];

// 创建 models 目录
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

function download(urlIndex) {
  if (urlIndex >= urls.length) {
    console.error('\n🚨 所有下载源均尝试失败！请检查您的网络连接并重试。');
    process.exit(1);
  }

  const url = urls[urlIndex];
  console.log(`\n🤖 正在尝试从源 ${urlIndex + 1} 下载 MobileNetV2 模型...`);
  console.log(`🔗 链接: ${url}`);

  const file = fs.createWriteStream(targetPath);

  const request = https.get(url, (response) => {
    // 处理 HTTP 重定向 (如 302 Found)
    if (response.statusCode === 301 || response.statusCode === 302) {
      console.log(`↪️ 正在重定向至: ${response.headers.location}`);
      file.close();
      fs.unlinkSync(targetPath); // 清除空文件
      
      // 发起重定向请求
      const redirectFile = fs.createWriteStream(targetPath);
      https.get(response.headers.location, (redirectResponse) => {
        handleResponse(redirectResponse, redirectFile, urlIndex);
      }).on('error', (err) => {
        redirectFile.close();
        fs.unlinkSync(targetPath);
        console.warn(`⚠️ 重定向源下载失败: ${err.message}`);
        download(urlIndex + 1);
      });
      return;
    }

    handleResponse(response, file, urlIndex);
  }).on('error', (err) => {
    file.close();
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    console.warn(`⚠️ 下载源 ${urlIndex + 1} 连接出错: ${err.message}`);
    download(urlIndex + 1);
  });
}

function handleResponse(response, fileStream, urlIndex) {
  if (response.statusCode !== 200) {
    fileStream.close();
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    console.warn(`⚠️ 响应失败 (HTTP ${response.statusCode})`);
    download(urlIndex + 1);
    return;
  }

  const totalLength = parseInt(response.headers['content-length'], 10) || 14200000; // 兜底 14.2MB
  let downloadedLength = 0;
  let lastProgress = -1;

  response.on('data', (chunk) => {
    downloadedLength += chunk.length;
    fileStream.write(chunk);

    const progress = Math.round((downloadedLength / totalLength) * 100);
    if (progress !== lastProgress && progress <= 100) {
      lastProgress = progress;
      process.stdout.write(`\r📥 下载进度: [${'='.repeat(Math.round(progress / 5))}${'-'.repeat(20 - Math.round(progress / 5))}] ${progress}% (${(downloadedLength / 1024 / 1024).toFixed(2)}MB / ${(totalLength / 1024 / 1024).toFixed(2)}MB)`);
    }
  });

  response.on('end', () => {
    fileStream.end();
    console.log('\n\n🎉 MobileNetV2 ONNX 模型已成功下载并放入对应目录！');
    console.log(`📂 保存路径: ${targetPath}`);
    process.exit(0);
  });
}

// 开始下载
download(0);
