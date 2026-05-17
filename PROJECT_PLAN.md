# WatchXM 项目计划书

> 照片管理美化小程序 —— 像醒图一样修图，像策展人一样评片
> 未来支持手机端 + PC 端多端互通，数据云端同步

---

## 1. 项目概述

### 1.1 定位
WatchXM 是一款**照片管理与美化**微信小程序，对标醒图的基础修图能力，同时加入**照片评级打分**系统，帮助用户管理、编辑和筛选照片。

> **未来规划**：WatchXM 将演进为**多端互通**的全平台照片管理解决方案，覆盖微信小程序（移动端）、Web 端（PC 浏览器）和桌面端（Electron/Tauri），基于云端数据同步实现照片、评分、编辑历史的跨设备无缝衔接。

### 1.2 目标用户
- 日常拍照爱好者，需要快速修图、加滤镜
- 摄影爱好者，需要对照片进行评级、筛选、整理
- 社交媒体内容创作者，需要批量处理照片

### 1.3 核心价值
| 维度 | 说明 |
|------|------|
| 管理 | 照片导入、相册分类、评级筛选 |
| 美化 | 裁剪旋转、滤镜、调色、涂鸦、文字 |
| 评级 | 星级评分、标签分类、智能排序 |
| **多端互通** 🚀 | 微信小程序 + PC Web + 桌面端，数据云端同步，编辑记录跨设备延续 |

---

## 2. 技术栈

| 层级 | 技术选型 | 说明 |
|------|----------|------|
| 框架 | 微信小程序原生框架 | 轻量、稳定，无需额外依赖 |
| 语言 | JavaScript + WXML + WXSS | 小程序标准技术栈 |
| 图片处理 | Canvas 2D API | 基础库 ≥2.9.0，新式 canvas 接口 |
| 滤镜引擎 | 自研像素级滤镜 + 参考 CamanJS/ImageFilters.js | 20+ 滤镜效果 |
| 裁剪 | wx.cropImage (2.26.0+) / 自研 Canvas 裁剪 | 兼容不同基础库版本 |
| 存储 | wx.cloud / 本地缓存 + 用户相册 | 图片存储 + 数据持久化 |
| 状态管理 | 全局 App + Page 数据 + 自定义 Store | 模块间共享状态 |
| **跨端同步** 🚀 | RESTful API + WebSocket / Server-Sent Events | 未来：小程序 ↔ Web ↔ 桌面端数据实时同步 |

---

## 3. 模块架构

```
watchxm/
├── app.js / app.json / app.wxss      # 应用入口
├── project.config.json                # 项目配置
│
├── core/                              # 【核心层】- 基础能力
│   ├── utils/                         # 工具函数
│   ├── store/                         # 全局状态管理
│   └── api/                           # API 封装
│
├── modules/                           # 【业务模块】
│   ├── album/                         # M1 - 相册管理模块
│   ├── editor/                        # M2 - 图片编辑模块
│   │   ├── filters/                   #   滤镜子模块
│   │   ├── adjust/                    #   调色子模块
│   │   ├── crop/                      #   裁剪旋转子模块
│   │   ├── text/                      #   文字子模块
│   │   └── doodle/                    #   涂鸦子模块
│   └── rating/                        # M3 - 评级打分模块
│
├── components/                        # 【公共组件】
│   ├── image-viewer/                  # 图片查看器
│   ├── star-rating/                   # 星级评分组件
│   ├── slider-bar/                    # 滑块调参组件
│   ├── filter-panel/                  # 滤镜选择面板
│   └── tool-bar/                      # 底部工具栏
│
└── pages/                             # 【页面】
    ├── index/                         # 首页 - 照片流
    ├── album/                         # 相册列表页
    ├── editor/                        # 图片编辑页
    ├── rating/                        # 评级管理页
    └── preview/                       # 图片预览大图页
```

### 3.1 模块依赖关系

```
首页 (index)
  ├── → 相册管理 (album)       [选择照片]
  ├── → 图片编辑 (editor)      [编辑照片]
  └── → 评级管理 (rating)      [查看评级]
  
图片编辑 (editor)
  └── 依赖: filters / adjust / crop / text / doodle (子模块)

评级管理 (rating)
  └── 依赖: star-rating (组件)
```

---

## 4. 功能模块详解

### M1 - 相册管理模块 (Album)

| 功能 | 优先级 | 描述 |
|------|--------|------|
| 照片导入 | P0 | 从相册选择/拍照导入 |
| 相册分类 | P1 | 创建/编辑/删除相册，照片归类 |
| 照片浏览 | P0 | 网格视图、列表视图 |
| 照片删除 | P0 | 单张/批量删除 |
| 搜索筛选 | P2 | 按日期/标签/评级筛选照片 |

### M2 - 图片编辑模块 (Editor)

#### M2.1 滤镜 (Filters) — P0
| 滤镜分类 | 数量 | 示例 |
|----------|------|------|
| 经典滤镜 | 8 | 黑白、复古、日系、胶片、LOMO、怀旧 |
| 人像滤镜 | 6 | 白皙、粉嫩、自然、暖阳、冷调 |
| 氛围滤镜 | 6+ | 极光、黄昏、清晨、电影感 |

实现方式：Canvas 2D 像素级 RGBA 通道运算 + 预设 LUT 查找表

#### M2.2 调色 (Adjust) — P0
| 参数 | 范围 | 说明 |
|------|------|------|
| 亮度 (Brightness) | -100 ~ +100 | 整体明暗 |
| 对比度 (Contrast) | -100 ~ +100 | 明暗反差 |
| 饱和度 (Saturation) | -100 ~ +100 | 色彩鲜艳度 |
| 色温 (Temperature) | -100 ~ +100 | 冷暖色调 |
| 高光 (Highlights) | -100 ~ +100 | 亮部细节 |
| 阴影 (Shadows) | -100 ~ +100 | 暗部细节 |
| 锐化 (Sharpen) | 0 ~ 100 | 边缘清晰度 |
| 暗角 (Vignette) | 0 ~ 100 | 四周暗化 |

#### M2.3 裁剪旋转 (Crop) — P0
| 功能 | 说明 |
|------|------|
| 自由裁剪 | 拖拽手柄自定义裁剪区域 |
| 比例裁剪 | 1:1 / 3:4 / 4:3 / 9:16 / 16:9 |
| 旋转 | 90°/180°/270° 旋转 |
| 翻转 | 水平翻转 / 垂直翻转 |

#### M2.4 文字 (Text) — P1
| 功能 | 说明 |
|------|------|
| 添加文字 | 输入文字，拖拽位置 |
| 字体样式 | 可选字体/颜色/大小/透明度 |
| 文字特效 | 阴影、描边、背景框 |

#### M2.5 涂鸦 (Doodle) — P1
| 功能 | 说明 |
|------|------|
| 画笔涂鸦 | 自由绘制，可调粗细/颜色 |
| 马赛克 | 区域模糊/像素化 |
| 贴纸 | 预设贴纸装饰 |

### M3 - 评级打分模块 (Rating)

| 功能 | 优先级 | 描述 |
|------|--------|------|
| 星级评分 | P0 | 1~5 星评分 |
| 评分标注 | P1 | 对照片打标签（如"精选""废片"） |
| 评级筛选 | P0 | 按星级筛选照片 |
| 评分统计 | P2 | 各星级数量统计 |
| 批量评分 | P1 | 多张照片批量打星 |

---

## 5. 页面结构与路由

```
Tab 导航 (底部 3 个 Tab)
├── 📷 照片 (index)          - 照片瀑布流 / 网格
├── ✨ 编辑 (editor入口)     - 选图后进入编辑页
└── ⭐ 评级 (rating)         - 评级管理

页面栈
├── pages/index/index        - 首页照片流 (Tab)
│   ├── → pages/album/album              - 相册列表
│   │   └── → pages/album/detail         - 相册内照片
│   └── → pages/preview/preview          - 大图预览
│       └── → pages/editor/editor        - 进入编辑
│
├── pages/editor/editor      - 图片编辑页 (Tab 入口选图后)
│   ├── filters-panel        - 滤镜面板 (组件)
│   ├── adjust-panel         - 调色面板 (组件)
│   ├── crop-panel           - 裁剪面板 (组件)
│   └── text/doodle          - 文字/涂鸦 (组件)
│
└── pages/rating/rating      - 评级管理页 (Tab)
    └── → pages/preview/preview          - 大图预览 + 评分
```

### 5.1 App.json 配置

```json
{
  "pages": [
    "pages/index/index",
    "pages/album/album",
    "pages/editor/editor",
    "pages/rating/rating",
    "pages/preview/preview"
  ],
  "tabBar": {
    "list": [
      { "text": "照片", "iconPath": "...", "pagePath": "pages/index/index" },
      { "text": "编辑", "iconPath": "...", "pagePath": "pages/editor/editor" },
      { "text": "评级", "iconPath": "...", "pagePath": "pages/rating/rating" }
    ]
  }
}
```

---

## 6. 数据结构设计

### 6.1 照片数据模型

```javascript
// 单张照片
{
  id: string,              // 唯一 ID (timestamp + random)
  src: string,             // 本地/网络 图片路径
  thumbnail: string,       // 缩略图路径
  width: number,           // 原始宽度
  height: number,          // 原始高度
  size: number,            // 文件大小 (bytes)
  
  // 相册归属
  albumId: string,         // 所属相册 ID
  albumName: string,       // 所属相册名称
  
  // 编辑历史 (支持撤销)
  editHistory: [
    {
      type: string,        // 'filter' | 'adjust' | 'crop' | 'text' | 'doodle'
      params: object,       // 操作参数
      timestamp: number
    }
  ],
  
  // 编辑后的图片
  editedSrc: string,       // 编辑后图片路径 (未保存时为 null)
  
  // 评级
  rating: number,          // 1~5 星级，0 表示未评级
  tags: string[],          // 标签 ['精选', '废片', '待修']
  
  // 元信息
  createTime: number,      // 导入时间戳
  shootTime: number,       // 拍摄时间 (EXIF)
  editTime: number,        // 最后编辑时间
  favorite: boolean        // 是否收藏
}
```

### 6.2 相册数据模型

```javascript
{
  id: string,
  name: string,            // 相册名称
  coverId: string,         // 封面照片 ID
  photoCount: number,      // 照片数量
  createTime: number,
  sortOrder: number        // 排序权重
}
```

### 6.3 数据存储策略

| 数据类型 | 存储方式 | 说明 |
|----------|----------|------|
| 照片文件 | 用户本地相册 + 小程序缓存 | 原图存本地，编辑图为临时文件 |
| 照片数据 | wx.setStorageSync | JSON 序列化，key-value 存储 |
| 编辑状态 | 页面 data + globalData | 编辑中状态内存存储 |
| 相册数据 | wx.setStorageSync | 与照片数据分开存储 |

### 6.4 全局状态 (Store)

```javascript
// core/store/index.js
{
  photos: [],               // 所有照片列表
  albums: [],               // 相册列表
  currentAlbum: null,       // 当前选中相册
  selectedPhotos: [],       // 选中照片（批量操作）
  currentPhoto: null,       // 当前查看/编辑的照片
  
  // 过滤器
  filterRating: 0,          // 评级筛选项, 0=全部
  filterAlbum: null,        // 相册筛选项
  sortBy: 'createTime',     // 排序方式
  sortOrder: 'desc',        // 排序方向
}
```

---

## 7. 开发路线图

### Phase 1：基础框架与相册管理（第 1~2 周）

| 任务 | 交付物 |
|------|--------|
| 项目结构搭建 | 完整目录、app.json 配置、Tab 导航 |
| Store 状态管理 | 全局数据模型、读写接口 |
| 首页照片流 | 照片网格展示、下拉刷新 |
| 相册功能 | 相册 CRUD、照片归类 |
| 照片导入 | 从相册选择、拍照、缩略图生成 |

### Phase 2：图片编辑核心（第 3~5 周）

| 任务 | 交付物 |
|------|--------|
| Canvas 引擎 | Canvas 2D 封装、图片加载与绘制 |
| 滤镜系统 | 20+ 像素级滤镜、预设滤镜面板 |
| 调色系统 | 亮度/对比度/饱和度等 8 项参数调节 |
| 裁剪旋转 | 比例裁剪、自由裁剪、旋转翻转 |
| 撤销/重做 | 编辑历史栈管理 |
| 保存导出 | 编辑后保存到相册 |

### Phase 3：评级系统与高级编辑（第 6~7 周）

| 任务 | 交付物 |
|------|--------|
| 星级评分 | 1~5 星评分组件、交互 |
| 评级筛选 | 按星级筛选、排序 |
| 标签系统 | 自定义标签、批量标注 |
| 文字编辑 | 添加文字、样式调整 |
| 涂鸦功能 | 画笔、马赛克 |

### Phase 4：优化与收尾（第 8 周）

| 任务 | 交付物 |
|------|--------|
| 性能优化 | 大图加载优化、Canvas 渲染优化 |
| 体验优化 | 加载状态、过渡动画、手势操作 |
| 兼容适配 | 不同机型、基础库版本兼容 |
| Bug 修复 | 全功能回归测试 |

### Phase 5：多端互通与云端同步（规划中）

> 将 WatchXM 从单一微信小程序扩展为覆盖手机端 + PC 端的多平台照片管理生态。

| 任务 | 交付物 |
|------|--------|
| 后端架构搭建 | 用户鉴权系统（OAuth/JWT）、RESTful API 设计、数据库（照片元数据 + 用户数据） |
| 云端存储 | 对接对象存储（腾讯云 COS / AWS S3 / 阿里云 OSS），照片原图 + 缩略图 + 编辑结果云端保存 |
| 小程序云端同步改造 | 本地 Store → 云端 Store 双写模式、增量同步策略、冲突检测与合并 |
| PC Web 端开发 | Webpack/Vite + React/Vue 搭建响应式照片管理界面，复用小程序核心业务逻辑（filter-engine） |
| 桌面端开发 | Electron / Tauri 封装，提供本地文件系统访问、大图高性能渲染、离线编辑能力 |
| 实时同步 | WebSocket / SSE 实现多端操作实时推送（如手机编辑 → PC 实时预览） |
| 共享相册 | 多用户协作、相册分享链接、权限管理（只读/可编辑） |
| 离线支持 | Service Worker + IndexedDB 本地缓存，离线编辑队列，上线后自动同步 |

---

## 8. 关键技术实现方案

### 8.1 滤镜引擎架构

```
┌─────────────────────────────────┐
│         FilterEngine            │
│  (core/utils/filter-engine.js)  │
├─────────────────────────────────┤
│  applyFilter(imageData, preset) │
│  applyAdjust(params)            │
│  applyCustom(pixelFunc)         │
└──────────┬──────────────────────┘
           │
    ┌──────┴──────┐
    ▼             ▼
┌────────┐  ┌──────────┐
│ Presets │  │ Adjusts  │
├────────┤  ├──────────┤
│ vintage │  │ brightness│
│ lomo    │  │ contrast  │
│ b/w     │  │ saturate  │
│ ...     │  │ ...       │
└────────┘  └──────────┘
```

核心接口：
```javascript
// 滤镜引擎
class FilterEngine {
  constructor(canvasId, width, height) {}
  
  // 应用预设滤镜
  applyPreset(name: string): Promise<void>
  
  // 调整参数
  setAdjust(param: string, value: number): void
  
  // 批量应用
  render(): Promise<string>  // 返回临时图片路径
}
```

### 8.2 编辑工作流

```
选图 → 原始图片 → 绘制到 Canvas → 应用滤镜/调色 → 实时预览
                                              ↓
                                        满意？→ 否 → 撤销/调整参数
                                         ↓ 是
                                    保存到相册 / 分享
```

### 8.3 评级交互流程

```
照片网格 → 单机进入大图预览
           ↓
      底部显示星级评分 (1~5)
           ↓
      点击星级 → 评分保存 → 更新照片数据
           ↓
      返回网格 → 按评级排序/筛选
```

---

## 9. 文件目录结构（详细）

```
watchxm/
├── app.js
├── app.json
├── app.wxss
├── project.config.json
├── sitemap.json
│
├── core/
│   ├── store/
│   │   ├── index.js           # 全局 Store
│   │   ├── actions.js         # 状态变更操作
│   │   └── keys.js            # Storage Key 常量
│   ├── utils/
│   │   ├── util.js            # 通用工具库
│   │   ├── filter-engine.js   # 滤镜引擎
│   │   ├── image-helper.js    # 图片处理工具
│   │   └── rating-helper.js   # 评级工具
│   └── api/
│       └── index.js           # API 封装
│
├── modules/
│   ├── album/
│   │   ├── album-model.js     # 相册数据模型
│   │   └── album-service.js   # 相册业务逻辑
│   ├── editor/
│   │   ├── filters/
│   │   │   ├── presets.js     # 滤镜预设定义
│   │   │   └── kernels.js     # 滤镜像素核函数
│   │   ├── adjust/
│   │   │   └── adjusts.js     # 调色参数定义
│   │   ├── crop/
│   │   │   └── crop.js        # 裁剪逻辑
│   │   ├── text/
│   │   │   └── text.js        # 文字编辑逻辑
│   │   └── doodle/
│   │       └── doodle.js      # 涂鸦逻辑
│   └── rating/
│       ├── rating-model.js    # 评级数据模型
│       └── rating-service.js  # 评级业务逻辑
│
├── components/
│   ├── image-viewer/
│   │   ├── index.js
│   │   ├── index.wxml
│   │   ├── index.wxss
│   │   └── index.json
│   ├── star-rating/
│   │   ├── index.js
│   │   ├── index.wxml
│   │   ├── index.wxss
│   │   └── index.json
│   ├── slider-bar/
│   │   ├── index.js
│   │   ├── index.wxml
│   │   ├── index.wxss
│   │   └── index.json
│   ├── filter-panel/
│   │   ├── index.js
│   │   ├── index.wxml
│   │   ├── index.wxss
│   │   └── index.json
│   └── tool-bar/
│       ├── index.js
│       ├── index.wxml
│       ├── index.wxss
│       └── index.json
│
└── pages/
    ├── index/
    │   ├── index.js
    │   ├── index.json
    │   ├── index.wxml
    │   └── index.wxss
    ├── album/
    │   ├── album.js
    │   ├── album.json
    │   ├── album.wxml
    │   └── album.wxss
    ├── editor/
    │   ├── editor.js
    │   ├── editor.json
    │   ├── editor.wxml
    │   └── editor.wxss
    ├── rating/
    │   ├── rating.js
    │   ├── rating.json
    │   ├── rating.wxml
    │   └── rating.wxss
    └── preview/
        ├── preview.js
        ├── preview.json
        ├── preview.wxml
        └── preview.wxss
```

---

## 10. 开发规范

### 10.1 编码规范
- **JavaScript**: ES6+ 标准，使用 `const`/`let`，避免 `var`
- **WXML**: 组件化，合理使用 `template`/`component`
- **WXSS**: 使用 CSS 自定义属性（变量），rpx 单位适配
- **命名**: camelCase 变量/函数，kebab-case 文件/组件

### 10.2 组件规范
- 公共组件放 `components/`，页面级组件放 `pages/*/components/`
- 组件必须有独立的 `.js/.wxml/.wxss/.json` 四个文件
- 组件使用 `Component` 构造器，避免直接用 `Page`

### 10.3 模块划分原则
- **高内聚、低耦合**：每个模块自包含，通过 Store 通信
- **单向数据流**：Store → 页面/组件，通过 action 修改状态
- **最少依赖**：模块间不直接引用，通过 core 层桥接

---

## 11. 风险与应对

| 风险 | 影响 | 应对方案 |
|------|------|----------|
| 小程序 Canvas 性能瓶颈 | 大图处理卡顿 | 压缩图处理、Web Worker 离线计算 |
| 基础库兼容性 | 裁剪等 API 低版本不可用 | 版本检测 + 自研降级方案 |
| 存储空间限制 | 照片过多超限 | 缩略图 + 懒加载 + 清理缓存 |
| 审核政策 | 图片编辑类审核严格 | 合规范畴、不加敏感功能 |

---

## 12. AI 智能模块 (M4)

### 12.1 模块定位
WatchXM 的 AI 能力层，为照片管理、美化、评级三大业务模块提供 AI 赋能。设计为**Provider 抽象模式**，可无缝切换不同 AI 后端（Mock → 腾讯云AI → 百度AI → 自研模型）。

### 12.2 AI 能力矩阵

| 能力 | 服务名称 | 功能说明 | 依赖模块 |
|------|----------|----------|----------|
| AI 评分 | `AIService.rating` | 美学评估、构图分析、内容识别 → 自动打星 | M3 - 评级 |
| AI 美颜 | `AIService.beauty` | 肤色调整、祛痘、磨皮、瘦脸、大眼 | M2 - 编辑 |
| AI 抠图 | `AIService.matting` | 人像分割、背景替换、产品图抠图 | M2 - 编辑 |
| AI 增强 | `AIService.enhance` | 超分辨率、降噪、去模糊、老照片修复 | M2 - 编辑 |

### 12.3 架构设计

```
core/ai/                            # AI 核心层
├── index.js                        # 统一入口，自动注册
├── provider.js                     # Provider 抽象基类 (接口契约)
├── providers/                      # 不同 AI 后端实现
│   ├── mock.js                     # Mock Provider (开发用)
│   ├── tencent.js                  # 腾讯云 AI (待接入)
│   ├── baidu.js                    # 百度 AI (待接入)
│   └── openai.js                   # OpenAI 兼容 (待接入)
├── services/                       # 业务服务层
│   ├── rating.js                   # AI 评分服务
│   ├── beauty.js                   # AI 美颜服务
│   ├── matting.js                  # AI 抠图服务
│   └── enhance.js                  # AI 增强服务
└── utils/
    └── image.js                    # 图片编解码工具
```

### 12.4 Provider 抽象层设计

```
┌──────────────────────────────────────────────────┐
│              AIProvider (抽象基类)                 │
├──────────────────────────────────────────────────┤
│  + analyze(filePath, options) → AnalysisResult    │
│  + beautify(filePath, params) → BeautifyResult    │
│  + matting(filePath, params) → MattingResult      │
│  + enhance(filePath, params) → EnhanceResult      │
│  + healthCheck() → boolean                        │
└──────────────────────┬───────────────────────────┘
                       │ implements
          ┌────────────┼────────────┐
          ▼            ▼            ▼
    MockProvider  TencentProvider  BaiduProvider
    (开发/测试用)   (腾讯云 AI)     (百度 AI)
```

### 12.5 数据流

```
页面/组件 → AIService.xxx.method() → AIProvider.xxx()
                                          ↓
                                    HTTP / 云函数
                                          ↓
                                    AI 服务商 API
                                          ↓
                                    返回结果
                                          ↓
                                    Provider 解析
                                          ↓
                                    Service 封装
                                          ↓
                                    页面/组件 ← Promise
```

### 12.6 API 接口规范

```javascript
// === Provider 契约 ===

// 分析图片 (评分 + 内容识别)
async analyze(filePath, options = {}) → {
  aestheticScore: number,     // 美学评分 1-100
  composition: {              // 构图分析
    ruleOfThirds: number,
    symmetry: number,
    leadingLines: number,
  },
  content: {                  // 内容识别
    labels: [{ name, confidence }],
    faces: [{ age, gender, emotion }],
  },
  quality: {                  // 画质评估
    sharpness: number,
    noise: number,
    exposure: number,
  }
}

// 美颜
async beautify(filePath, params = {
  skinSmooth: 0-100,         // 磨皮
  skinTone: 0-100,           // 肤色
  removeBlemish: true,       // 祛痘
  thinFace: 0-100,           // 瘦脸
  bigEyes: 0-100,            // 大眼
}) → { resultPath: string }

// 抠图
async matting(filePath, params = {
  type: 'human' | 'product', // 抠图类型
  refine: true,               // 精细边缘
}) → {
  resultPath: string,         // 抠图结果 (透明背景 PNG)
  foregroundPath: string,     // 前景路径
  maskPath: string,           // 蒙版路径
}

// 图片增强
async enhance(filePath, params = {
  type: 'superres' | 'denoise' | 'deblur' | 'restore',
  scale: 2,                   // 放大倍数 (superres)
}) → { resultPath: string }
```

### 12.7 Mock Provider 开发策略

开发阶段使用 Mock Provider 返回模拟数据，让 UI 开发和逻辑开发不受 AI 后端制约：

| 能力 | Mock 行为 |
|------|-----------|
| AI 评分 | 基于图片亮度/色彩分布模拟评分 50-95 分 |
| AI 美颜 | 将原始图片返回，模拟处理耗时 500ms |
| AI 抠图 | 返回原始图片 + 生成纯白蒙版，模拟耗时 800ms |
| AI 增强 | 返回原始图片，模拟耗时 1000ms |

### 12.8 切换 Provider

```javascript
// 在 app.js 中配置
const ai = require('./core/ai/index');

// 开发环境用 Mock
ai.use(new ai.providers.MockProvider());

// 生产环境切换为真实 AI
// ai.use(new ai.providers.TencentProvider({ secretId, secretKey }));
// ai.use(new ai.providers.BaiduProvider({ apiKey, secretKey }));
```

### 12.9 开发路线 (Roapmap 补充)

| Phase | AI 里程碑 |
|-------|-----------|
| Phase 1 | AI 模块架子搭建、Mock Provider、AI 评分服务 |
| Phase 2 | AI 美颜 + 抠图服务接入 Mock 并 UI 联调 |
| Phase 3 | AI 增强服务，接入真实 AI Provider |
| Phase 4 | Provider 切换机制、容错降级、性能优化 |

---

---

## 13. 多端互通架构规划（未来方向）

### 13.1 整体架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                        多端互通架构总览                               │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐           │
│  │  微信小程序    │    │   PC Web 端   │    │   桌面端      │           │
│  │  (移动端)      │    │  (浏览器)     │    │ (Electron)   │           │
│  │               │    │              │    │              │           │
│  │  WXML+WXSS   │    │  React/Vue  │    │  Electron +  │           │
│  │  原生组件     │    │  响应式布局   │    │  本地 FS 访问  │           │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘           │
│         │                   │                   │                    │
│         └───────────────────┼───────────────────┘                    │
│                             │  HTTPS / WebSocket                    │
│                             ▼                                        │
│              ┌──────────────────────────────┐                       │
│              │        API Gateway           │                       │
│              │   (Nginx / Cloudflare)       │                       │
│              └──────────┬───────────────────┘                       │
│                         │                                           │
│          ┌──────────────┼──────────────┐                            │
│          ▼              ▼              ▼                             │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐                      │
│  │ 鉴权服务    │ │  业务 API   │ │ 实时推送    │                      │
│  │ (OAuth)    │ │ (RESTful)  │ │ (WebSocket) │                      │
│  └────────────┘ └────────────┘ └────────────┘                      │
│                         │                                           │
│          ┌──────────────┼──────────────┐                            │
│          ▼              ▼              ▼                             │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐                      │
│  │  关系型 DB  │ │   对象存储  │ │    缓存     │                      │
│  │ (PostgreSQL)│ │ (COS/S3)  │ │  (Redis)   │                      │
│  └────────────┘ └────────────┘ └────────────┘                      │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 13.2 多端能力矩阵

| 能力 | 微信小程序 | PC Web 端 | 桌面端 (Electron) |
|------|-----------|-----------|-------------------|
| 照片导入 | 📱 相册/拍照 | 🖥️ 文件上传/拖拽 | 📂 本地文件夹监听 |
| 照片编辑 | Canvas 2D (受限) | Canvas 2D + WebGL | 原生 Canvas + GPU |
| AI 评分 | 云端 API 调用 | 云端 API 调用 | 云端 + 本地模型 |
| 滤镜预设 | ✅ 完整 | ✅ 完整 | ✅ 完整 + 自定义 |
| 批处理 | 有限 (小程序限制) | ✅ 完整 | ✅ 完整 + 脚本 |
| 离线编辑 | ❌ | ❌ (需 PWA) | ✅ 完整离线 |
| 本地文件访问 | ❌ (沙箱) | ❌ (浏览器沙箱) | ✅ 全权限 |
| 大图处理 | 压缩图 (受限内存) | 渐进式加载 | 原生内存管理 |
| 云同步 | ✅ | ✅ | ✅ |
| 共享协作 | ❌ | ✅ 链接分享 | ❌ |

### 13.3 云端数据同步策略

#### 13.3.1 数据模型扩展

```javascript
// 多端互通后的照片数据模型（增量字段）
{
  // ...原有字段...

  // 云端同步
  cloudId: string,           // 云端唯一 ID
  syncStatus: 'local' | 'synced' | 'conflict' | 'dirty',
  syncVersion: number,       // 乐观锁版本号
  lastSyncedAt: number,      // 最后同步时间戳

  // 多端归属
  deviceSource: 'weapp' | 'web' | 'desktop',  // 来源端
  deviceId: string,          // 设备标识
  creatorId: string,         // 创建者用户 ID

  // 共享相册
  sharedAlbums: [{
    albumId: string,
    permission: 'view' | 'edit',
    sharedBy: string,
    sharedAt: number,
  }],
}
```

#### 13.3.2 同步流程

```
用户操作 (任何一端)
      │
      ▼
本地 Store 更新 + 标记 dirty
      │
      ▼
同步队列 (待处理)
      │
      ├── 网络可用 ──→ 批量上传变更
      │                    │
      │                    ▼
      │              服务端合并 (版本号 + 时间戳)
      │                    │
      │           ┌────────┼────────┐
      │           ▼        ▼        ▼
      │       无冲突    有冲突    服务端胜出
      │           │        │        │
      │           ▼        ▼        ▼
      │      更新版本  标记冲突  强制覆盖
      │           │        │        │
      └───────────┴────────┴────────┘
                           │
                           ▼
                     推送通知其他端
                           │
                           ▼
                     各端拉取最新数据
```

#### 13.3.3 冲突解决策略

| 冲突类型 | 策略 | 说明 |
|----------|------|------|
| 编辑冲突 (同照片同参数) | 时间戳优先 + 人工确认 | 保留最近编辑，弹出冲突提示由用户选择 |
| 标签冲突 (同照片不同标签) | 合并并集 | 标签无排他性，自动合并 |
| 评分冲突 (同照片不同评分) | 取最新 | 评分是覆盖操作，以最后编辑为准 |
| 删除冲突 (一端删除一端编辑) | 删除优先 | 已删除照片的编辑视为无效 |

### 13.4 PC Web 端适配方案

#### 13.4.1 技术选型

| 维度 | 方案 | 理由 |
|------|------|------|
| UI 框架 | React 18 + TypeScript | 生态丰富、SSR 支持 |
| 构建工具 | Vite | 极速 HMR、Tree-shaking |
| 状态管理 | Zustand / Jotai | 轻量、TS 友好、与小程序 Store 概念对齐 |
| 路由 | React Router v6 | 懒加载、嵌套路由 |
| 样式方案 | Tailwind CSS + CSS Modules | 原子化、响应式 |
| 图片处理 | Canvas 2D + WebGL (PixiJS) | 高性能像素级滤镜渲染 |
| HTTP 客户端 | TanStack Query | 缓存/重试/乐观更新 |
| 实时通信 | Socket.io-client | WebSocket 自动重连 |

#### 13.4.2 UI 适配差异

```
小程序 (375px 宽度):
  ┌─────────────────────┐
  │  顶部导航 (固定)      │
  ├─────────────────────┤
  │                     │
  │   照片网格 (3列)      │
  │                     │
  ├─────────────────────┤
  │  底部 Tab 导航       │
  └─────────────────────┘

PC Web (1440px 宽度):
  ┌──────────┬──────────────────────────┐
  │  侧边栏   │                          │
  │  ─────── │    照片网格 (自适应列数)    │
  │  相册     │                          │
  │  标签     │   ┌─────┬─────┬─────┐   │
  │  评分     │   │     │     │     │   │
  │  设置     │   └─────┴─────┴─────┘   │
  │          │                          │
  │          │    右侧详情面板            │
  │          │    (选中照片后展开)        │
  └──────────┴──────────────────────────┘
```

#### 13.4.3 业务逻辑复用策略

```
core/                          # 跨平台共享的核心逻辑
├── modules/
│   ├── editor/
│   │   ├── filters/           # ✅ 纯函数，直接复用
│   │   │   ├── kernels.js     #    21 个像素滤镜 (无平台依赖)
│   │   │   └── presets.js     #    15 个预设 (纯数据)
│   │   ├── adjust/
│   │   │   └── adjusts.js     # ✅ 8 个调色参数 (纯数据)
│   │   └── filter-engine.bridge.js  # 🔄 平台桥接层
│   ├── tag/
│   │   ├── tag-model.js       # ✅ 标签模型 (纯数据)
│   │   └── tag-service.js     # ✅ 标签服务 (无 UI 依赖)
│   ├── album/
│   │   ├── album-model.js     # ✅ 相册模型 (纯数据)
│   │   └── album-service.js   # ✅ 相册服务 (无 UI 依赖)
│   └── rating/
│       ├── rating-model.js    # ✅ 评级模型 (纯数据)
│       └── rating-service.js  # ✅ 评级服务 (无 UI 依赖)
├── store/
│   └── index.js               # 🔄 Store 核心逻辑可复用，存储层需适配
├── ai/
│   └── services/              # ✅ AI 服务 (与平台解耦)
└── utils/
    └── util.js                # ✅ 纯工具函数
```

### 13.5 桌面端选型对比

| 方案 | 优势 | 劣势 | 推荐场景 |
|------|------|------|----------|
| **Electron** | 生态成熟、Chrome DevTools、自动更新 | 包体大 (~150MB)、内存占用高 | 快速交付、团队熟悉 Web 技术 |
| **Tauri** | 包体极小 (~5MB)、Rust 性能、系统原生 | 生态较新、插件不够丰富 | 性能敏感、追求体积的应用 |
| **Flutter Desktop** | 单语言跨端、高性能渲染 | 无法复用 Web 组件、UI 需重写 | 不推荐 (业务逻辑复用困难) |

### 13.6 分阶段演进路线

| 阶段 | 目标 | 关键任务 | 里程碑 |
|------|------|----------|--------|
| **P5-A** | 后端基建 | 用户系统 + API 设计 + 对象存储接入 | 用户可注册登录，照片上传至云端 |
| **P5-B** | 小程序云同步 | Store 双写模式、增量同步、冲突处理 | 小程序照片/评分/标签跨设备同步 |
| **P5-C** | PC Web MVP | React 端搭建、核心业务逻辑复用、基础UI | Web 端可浏览/评分/同步照片 |
| **P5-D** | 桌面端 | Electron/Tauri 封装、本地 FS 访问、离线编辑 | 桌面端可离线编辑 + 自动同步 |
| **P5-E** | 协作与生态 | 共享相册、链接分享、权限管理、API 开放 | 多用户协作、第三方集成 |

### 13.7 技术风险与应对

| 风险 | 影响 | 应对方案 |
|------|------|----------|
| 小程序与 Web 渲染差异 | 滤镜效果不一致 | 统一 pixel pipeline 测试套件、像素级 diff 对比 |
| 云同步数据冲突 | 用户数据丢失 | 版本号乐观锁 + 冲突提示 UI + 操作可回滚 |
| 照片存储成本 | 云存储费用增长 | 分层存储（热/冷）、缩略图优先、用户主动清理 |
| 跨端 UI 一致性 | 用户体验割裂 | 设计系统（Design Token）、组件库跨端复用 |
| 小程序审核限制 | 部分功能无法过审 | 核心功能保留在小程序，进阶功能引导至 Web/桌面端 |
