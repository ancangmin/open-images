# WatchXM 项目文件清单

> 照片管理美化微信小程序 —— 完整文件分类与说明
> 涵盖 Phase 1（框架）、Phase 2（编辑核心）、Phase 3（评级增强+标签+AI 集成）
> 规划 Phase 5 多端互通：微信小程序 + PC Web + 桌面端云端同步

---

## 目录

1. [项目根文件](#1-项目根文件)
2. [Core 核心层](#2-core-核心层)
3. [Modules 业务模块](#3-modules-业务模块)
4. [Components 公共组件](#4-components-公共组件)
5. [Pages 页面](#5-pages-页面)
6. [Assets 静态资源](#6-assets-静态资源)
7. [文档](#7-文档)
8. [文件统计](#8-文件统计)

---

## 1. 项目根文件

位于项目根目录，微信小程序必需的入口文件。

| 文件 | 大小 | 说明 |
|------|------|------|
| `app.js` | 761B | **应用入口**。初始化 Store 和 AI 模块，注册全局生命周期 |
| `app.json` | 1.2KB | **应用配置**。注册 5 个页面 + 3 Tab 导航栏 + 全局 star-rating 组件 + 窗口样式 |
| `app.wxss` | 2.7KB | **全局样式**。CSS 变量体系、工具类、加载/空状态组件样式 |
| `project.config.json` | 962B | **项目配置**。微信开发者工具编译/上传配置 |
| `sitemap.json` | 61B | **索引配置**。微信搜索索引规则 |

---

## 2. Core 核心层

### 2.1 Store — 全局状态管理

> 路径：`core/store/`
> 
> 单例模式，管理照片和相册数据，通过 `wx.setStorageSync` 持久化。
> 页面通过 `store.getPhotos()` / `store.actions.addPhoto()` 读写数据。

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 5.2KB | **Store 入口**。数据加载/保存、查询方法，支持标签/无评分/AI 评分筛选，`getAIStats()` 统计 |
| `actions.js` | 6.7KB | **数据操作层**。新增：`batchToggleTag()`、`batchSetRating()`、`setAIScore()` 批量操作 |
| `keys.js` | 216B | **Storage Key 常量**。统一管理 wx.setStorageSync 的 key 名 |

**数据模型（Phase 3 增强）**：

```
Photo {
  id, src, thumbnail, width, height, size
  albumId, albumName
  editHistory: [{ type, params, timestamp }]
  editedSrc, rating (0-5, 支持 0.5), tags[] (+ aiScore, aiRawScore, aiAnalysis)
  createTime, shootTime, editTime, favorite
}

Album {
  id, name, coverId, photoCount, createTime, sortOrder
}
```

### 2.2 Utils — 工具函数

> 路径：`core/utils/`

| 文件 | 大小 | 说明 |
|------|------|------|
| `util.js` | 3.2KB | **通用工具**。generateId、formatDate、timeAgo、formatSize、debounce/throttle、Storage 安全读写、toast |
| `image-helper.js` | 3.3KB | **图片工具**。封装 wx API：chooseImage、getImageInfo、compressImage、previewImage、saveImageToAlbum |
| `rating-helper.js` | 1.4KB | **评级工具**。getStarLabel、getStarColor、renderStars、groupByRating |

### 2.3 AI — 智能模块

> 路径：`core/ai/`
> 
> Provider 模式设计，可无缝切换 Mock / 腾讯云 / 百度 AI 后端。
> 4 大 AI 服务：评分、美颜、抠图、增强。

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 2.9KB | **AI 模块入口**。单例管理器，注册 Provider 后暴露 4 个 Service |
| `provider.js` | 4.5KB | **Provider 抽象基类**。接口契约：analyze / beautify / matting / enhance |
| `providers/mock.js` | 5.4KB | **Mock Provider**。开发用模拟实现，返回拟真数据 + 随机延迟 |
| `services/rating.js` | 4.1KB | **AI 评分服务**。美学评分 1-100→映射 1-5 星、构图分析、内容识别、批量分析、评语建议 |
| `services/beauty.js` | 2.8KB | **AI 美颜服务**。磨皮/肤色/祛痘/瘦脸/大眼、一键美颜/自然美颜 |
| `services/matting.js` | 3.3KB | **AI 抠图服务**。人像/产品抠图、背景替换、前景合成 |
| `services/enhance.js` | 2.8KB | **AI 增强服务**。超分辨率 2x-4x、降噪、去模糊、老照片修复 |
| `utils/image.js` | 5.6KB | **AI 图片工具**。Canvas 2D 像素读写、压缩、Base64、图片信息 |

**AI 架构**：

```
页面 → AIService.xxx.method()
              ↓
       Provider.analyze/beautify/matting/enhance
              ↓
       MockProvider (dev) | TencentProvider/BaiduProvider (prod)
```

**Phase 3 集成**：预览页一键调用 `aiModule.rating.getStarRating()`，展示 AI 建议评分和改善建议。

---

## 3. Modules 业务模块

### 3.1 Album — 相册管理

> 路径：`modules/album/`

| 文件 | 大小 | 说明 |
|------|------|------|
| `album-model.js` | 514B | **相册数据模型**。create() 工厂方法、validateName() 校验 |
| `album-service.js` | 1.3KB | **相册业务服务**。CRUD 操作、照片移入/移出、封面获取 |

### 3.2 Rating — 评级管理

> 路径：`modules/rating/`

| 文件 | 大小 | 说明 |
|------|------|------|
| `rating-model.js` | 798B | **评级数据模型**。StarConfig 配置（标签/颜色/描述）、预设标签、校验 |
| `rating-service.js` | 1.7KB | **评级业务服务**。评分/批量评分、标签管理、按星级筛选、分布统计 |

### 3.3 Editor — 图片编辑（Phase 2 新增）

> 路径：`modules/editor/`
> 
> Canvas 2D 像素级图片编辑引擎，支持滤镜、调色、裁剪、文字、涂鸦。

| 文件 | 大小 | 说明 |
|------|------|------|
| `filter-engine.js` | 12.5KB | **核心引擎**。Canvas 2D 三层架构（original/current/history），滤镜/调色/裁剪入口 |
| `editor-history.js` | 1.7KB | **撤销历史**。20 步 undo/redo 栈，快照管理，`_saveSnapshot()` + `undo()` + `redo()` |
| `filters/kernels.js` | 13.2KB | **21 个像素滤镜**。灰度/反色/二值化/棕褐色/冷色/暖色/模糊/锐化/边缘检测/浮雕/马赛克/素描/油画等 |
| `filters/presets.js` | 4.9KB | **15 个预设滤镜**。日系/复古/胶片/黑白/清新/电影/黄昏/糖果/水粉/旧照片等 |
| `adjust/adjusts.js` | 1.6KB | **8 个调色参数**。亮度/对比度/饱和度/色相/色温/高光/阴影/暗角 |
| `crop/crop.js` | 1.6KB | **裁剪工具**。自由/1:1/3:2/4:3/16:9/9:16 比例、90°旋转、水平/垂直翻转 |
| `text/text.js` | 2.1KB | **文字工具**。TextLayer + TextElement 类，position/size/rotate 变换、draw 方法 |
| `doodle/doodle.js` | 2.6KB | **涂鸦工具**。brush（颜色/粗细/透明度）+ mosaic（马赛克绘制）+ stroke 回放 + erase（擦除） |

**编辑引擎架构**：

```
FilterEngine (singleton)
  ├── init(canvas, imagePath)     → 加载图片到 Canvas
  ├── applyPreset(name)            → 组合多个 kernel 调用
  ├── applyKernel(name, ...args)   → 单步像素滤镜
  ├── adjust(name, value)          → 调色参数
  ├── crop(rect) / rotate(deg)     → 几何变换
  ├── addTextLayer(text, opts)     → 文字层
  ├── startDoodle(type, opts)      → 涂鸦
  ├── undo() / redo()              → 20 步撤销重做
  └── export() → filePath          → 导出结果
```

### 3.4 Tag — 标签系统（Phase 3 新增）

> 路径：`modules/tag/`

| 文件 | 大小 | 说明 |
|------|------|------|
| `tag-model.js` | 1.9KB | **标签数据模型**。10 个预设标签（精选/废片/待修/人像/风景等）、12 色调色板、创建工厂 |
| `tag-service.js` | 4.8KB | **标签业务服务**。标签定义 CRUD + 持久化、照片-标签关系管理、批量添加/移除、预设初始化 |

---

## 4. Components 公共组件

> 路径：`components/*/`
> 
> 每个组件 4 文件：`index.js` + `index.wxml` + `index.wxss` + `index.json`
> 使用 `Component()` 构造器，property 驱动。

### 4.1 star-rating — 星级评分（Phase 3 增强）

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 4.0KB | **Props**：value/max/size/disabled/aiScore/showAI/colorMode；支持 0.5 半星、AI 评分对比、弹跳动画、颜色渐变 |
| `index.wxml` | 1.7KB | **渲染**：用户星星（半星通过 CSS overflow 遮罩）+ AI 建议星星（蓝色）+ 「应用」按钮 |
| `index.wxss` | 1.8KB | **样式**：点击缩放 1.25x、starBounce 关键帧动画、半星 mask、AI 标签/按钮样式 |
| `index.json` | 44B | `{ "component": true }` |

**Phase 3 特性**：
- 半星支持：CSS `overflow: hidden` + right 50% mask 实现
- AI 对比：`showAI` + `aiScore` props，蓝色小星星 + 「应用」按钮
- 动画：`star-tap` → starBounce 关键帧 0.2s scale 1→1.35→1
- 色彩：每星颜色渐变（1星淡橙→5星亮橙）

### 4.2 image-viewer — 图片查看器

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 769B | src/mode/radius 属性，加载/错误状态管理，preview 事件 |
| `index.wxml` | 621B | 三态渲染：图片/加载中/加载失败 |
| `index.wxss` | 771B | 加载动画（spinner）、错误占位样式 |
| `index.json` | 44B | `{ "component": true }` |

### 4.3 slider-bar — 滑块调参

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 427B | min/max/value/step/label 属性，change 事件 |
| `index.wxml` | 404B | 标签头 + 原生 slider |
| `index.wxss` | 240B | 标签/值水平排列 |
| `index.json` | 44B | `{ "component": true }` |

### 4.4 tool-bar — 底部工具栏

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 396B | items/activeId 数组驱动，select 事件 |
| `index.wxml` | 462B | 循环渲染工具项，active 高亮 |
| `index.wxss` | 438B | 固定底部、flex 均匀分布 |
| `index.json` | 44B | `{ "component": true }` |

---

## 5. Pages 页面

> 路径：`pages/*/`
> 
> 每个页面 4 文件 + 独立的 JSON 配置。
> 底部 3 Tab：照片 | 编辑 | 评级，另有相册和预览 2 个子页面。

### 5.1 index — 首页（照片流）

**导航位置**：Tab 1（默认首页）

| 文件 | 大小 | 说明 |
|------|------|------|
| `index.js` | 5.9KB | 照片加载/导入 + 批量选择模式（长按进入）+ 批量评分/标签/删除 |
| `index.wxml` | 4.2KB | 统计栏 + 选择模式头 + 3列网格（复选框叠加）+ 底部批量操作栏 + 标签选择器 |
| `index.wxss` | 4.9KB | 选择态蓝色边框、复选框圆形选中/未选中、底部批量操作栏固定、FAB 隐藏动画 |
| `index.json` | 132B | 启用下拉刷新、导航栏标题 |

**Phase 3 新增功能**：
- 长按图片 → 进入多选模式（蓝色边框 + 右上角圆形复选框）
- 批量操作栏（底部固定）：1-5星快捷评分 + 标签 + 删除
- 数量统计：`已选 N 张` + 取消按钮
- FAB 按钮在选模式中自动隐藏
- 标签选择器弹窗（底部弹出）

### 5.2 album — 相册管理

**导航位置**：从首页进入（子页面）

| 文件 | 大小 | 说明 |
|------|------|------|
| `album.js` | 2.3KB | 相册 CRUD、弹窗输入、编辑/删除操作 |
| `album.wxml` | 2.0KB | 相册卡片 2列网格 + 弹窗对话框 |
| `album.wxss` | 2.6KB | 卡片封面/渐变占位/弹窗模态样式 |
| `album.json` | 99B | 启用下拉刷新 |

### 5.3 editor — 图片编辑

**导航位置**：Tab 2（编辑入口）

| 文件 | 大小 | 说明 |
|------|------|------|
| `editor.js` | 10.3KB | 全 Phase 2 实现：Canvas 初始化 + 5 工具面板切换 + 滤镜/调色/裁剪/文字/涂鸦交互 + 撤销/重做 + 保存/导出 |
| `editor.wxml` | 6.0KB | 顶部栏 + Canvas + 5 个工具面板（含 21 个滤镜网格 + 15 个预设网格 + 调色滑块 + 裁剪比例 + 文字输入 + 涂鸦设置） |
| `editor.wxss` | 4.8KB | 暗色主题、滚动面板、像素滤镜网格 4列、预设网格 3列、涂鸦条 |
| `editor.json` | 122B | 基本配置 |

**Phase 2 完整功能**：
- 滤镜（Filters）：21 像素级滤镜 + 15 预设滤镜组合，网格展示
- 调色（Adjust）：亮度/对比度/饱和度/色温/高光/阴影/暗角 共 8 参数
- 裁剪（Crop）：6 种比例 + 自由 + 旋转 + 翻转
- 文字（Text）：添加/拖拽/编辑/删除文字层
- 涂鸦（Doodle）：画笔（颜色/粗细）+ 马赛克 + 擦除
- 撤销/重做：20 步历史栈

### 5.4 rating — 评级管理（Phase 3 增强）

**导航位置**：Tab 3

| 文件 | 大小 | 说明 |
|------|------|------|
| `rating.js` | 4.1KB | 评分统计 + AI 评分统计 + 分布 + 筛选（含未评分）+ 排序（时间/评分/AI评分） + 标签筛选 |
| `rating.wxml` | 6.2KB | 统计卡片 + AI 统计行 + 分布条（含"未评"条）+ 筛选胶囊 + 排序按钮 + 标签筛选条 + 照片网格 |
| `rating.wxss` | 5.1KB | AI 统计样式、未评分分布条（灰色）、排序选择器弹窗、标签色块样式 |
| `rating.json` | 99B | 启用下拉刷新 |

**Phase 3 新增功能**：
- AI 评分统计行：AI 已评张数、AI 均分、AI 与人工偏差
- 排序选择器：导入时间 / 评分 / AI 评分（升降序）
- 未评分筛选：`-1` 筛选值，分布条新增灰色"未评"条
- 标签筛选：标签色块横滚条，点击切换/取消
- 照片网格增强：AI 评分蓝色徽章、标签小圆点指示

### 5.5 preview — 图片预览（Phase 3 增强）

**导航位置**：从首页/评级页点击照片进入（子页面）

| 文件 | 大小 | 说明 |
|------|------|------|
| `preview.js` | 6.0KB | 照片加载 + 星级评分 + AI 一键评分 + 标签显示/编辑 + 收藏/编辑/删除/保存 |
| `preview.wxml` | 5.3KB | 全屏图 + 可滚动底部面板（评分/star-rating 组件/AI分析按钮/AI建议/标签色块/照片信息/操作栏）+ 标签选择器弹窗 |
| `preview.wxss` | 4.4KB | 暗色背景、section 分区、AI 按钮样式、标签色块（border-color + 透明度背景）、标签选择器底栏、AI 建议区域 |
| `preview.json` | 125B | 引入 star-rating 组件 |

**Phase 3 新增功能**：
- AI 一键评分：调用 `aiModule.rating.getStarRating()`，显示建议星星 + 「应用」按钮
- AI 建议面板：`aiModule.rating.getSuggestions()` 返回构图/曝光/清晰度等改善建议
- 标签系统：标签色块展示 + 「+ 添加」按钮 → 底部标签选择器弹窗（多选）
- 标签操作：点击单个标签可切换（添加/移除），选中标签 ✓ 标记
- AI 状态管理：加载态 spinner、已评分标记、可重新分析

---

## 6. Assets 静态资源

| 文件 | 大小 | 说明 |
|------|------|------|
| `assets/icons/photos.png` | 286B | Tab 照片图标（灰色） |
| `assets/icons/photos-active.png` | 286B | Tab 照片图标（蓝色，选中态） |
| `assets/icons/edit.png` | 286B | Tab 编辑图标 |
| `assets/icons/edit-active.png` | 286B | Tab 编辑图标（选中态） |
| `assets/icons/rating.png` | 286B | Tab 评级图标 |
| `assets/icons/rating-active.png` | 286B | Tab 评级图标（选中态） |

> 图标目前为占位符，后续替换为正式设计稿图标（建议 48x48 PNG）。

---

## 7. 文档

| 文件 | 大小 | 说明 |
|------|------|------|
| `PROJECT_PLAN.md` | 24KB | **项目计划书**。12 章节，含模块架构、数据结构、开发路线、AI 设计 |
| `PROJECT_FILES.md` | 本文件 | **文件清单**。所有文件分类说明，涵盖 Phase 1/2/3 |

---

## 8. 文件统计

| 层级 | 目录 | 文件数 | 代码量 |
|------|------|--------|--------|
| 根文件 | `/` | 5 | ~5.7KB |
| 核心层 | `core/store/` | 3 | ~12.1KB |
| 核心层 | `core/utils/` | 3 | ~7.8KB |
| 核心层 | `core/ai/` | 8 | ~29.4KB |
| 业务模块 | `modules/album/` | 2 | ~1.8KB |
| 业务模块 | `modules/rating/` | 2 | ~2.5KB |
| 业务模块 | `modules/editor/` (Phase 2) | 8 | ~40.0KB |
| 业务模块 | `modules/tag/` (Phase 3) | 2 | ~6.7KB |
| 公共组件 | `components/` | 16 | ~11.4KB |
| 页面 | `pages/` | 20 | ~74.5KB |
| 资源 | `assets/` | 6 | ~1.7KB |
| 文档 | `/` | 2 | ~24KB |
| **合计** | | **77** | **~218KB** |

### 文件类型分布

| 类型 | 数量 | 说明 |
|------|------|------|
| `.js` | 38 | JavaScript 逻辑代码 |
| `.json` | 12 | 配置文件（页面/组件/项目） |
| `.wxml` | 9 | 微信模板文件 |
| `.wxss` | 10 | 微信样式文件（含 app.wxss） |
| `.md` | 2 | 项目文档 |
| `.png` | 6 | 图标资源 |

### Phase 变更汇总

| Phase | 新增/修改文件 | 核心产出 |
|-------|--------------|----------|
| **Phase 1** | 56 文件（新建） | Store / Utils / AI 模块 / 4 组件 / 5 页面 / Tab 导航 |
| **Phase 2** | 8 文件（新增）+ 3 文件（修改） | FilterEngine / 21 滤镜 / 15 预设 / 调色/裁剪/文字/涂鸦 |
| **Phase 3** | 2 文件（新增）+ 12 文件（修改） | 标签系统 / AI 评分集成 / 批量操作 / 增强评分组件 / 排序筛选 |
| **Phase 5** 🚀 | 规划中 | 后端基建 / 云同步 / PC Web 端 / 桌面端 / 共享协作 |

---

> 最后更新：2026-05-17
> 
> 下一阶段建议：Phase 4 — 性能优化（大图处理、Canvas 渲染优化）、兼容性测试、占位图标替换为正式设计稿。
> 
> 远期规划：Phase 5 — 多端互通，详见 PROJECT_PLAN.md 第 13 章。
