// ============================================
// 智绘 (ZhiHui) — 全局可调参数常量
// ============================================

// ── 画质诊断阈值 ──
export const DIAGNOSTICS = {
  /** 分析用缩略图最大边长 (像素) */
  ANALYSIS_MAX_SIDE: 128,
  /** 过曝亮度阈值 (CCIR 601 Y 分量) */
  OVEREXPOSURE_Y_THRESHOLD: 250,
  /** 欠曝亮度阈值 */
  UNDEREXPOSURE_Y_THRESHOLD: 12,
  /** 过曝像素比例阈值 (超过此比例判定为过曝) */
  OVEREXPOSURE_RATIO: 0.12,
  /** 欠曝像素比例阈值 */
  UNDEREXPOSURE_RATIO: 0.30,
  /** 拉普拉斯方差阈值 (低于此值判定为模糊) */
  BLUR_LAPLACIAN_VARIANCE: 80,
} as const;

// ── 美颜参数 ──
export const BEAUTY = {
  /** 磨皮最大卷积半径 */
  SKIN_SMOOTH_MAX_RADIUS: 8,
  /** 磨皮颜色 sigma 基准值 */
  SKIN_SMOOTH_SIGMA_COLOR: 40,
  /** 美白亮度增量 */
  WHITEN_BRIGHTNESS_BOOST: 40,
  /** 亮眼亮度增量 */
  EYE_BRIGHTEN_BOOST: 30,
  /** 祛斑最大卷积半径 */
  BLEMISH_MAX_RADIUS: 3,
} as const;

// ── 人脸检测 ──
export const FACE_DETECTION = {
  /** 肤色像素最小占比 (低于此比例认为无人脸) */
  MIN_SKIN_RATIO: 0.005,
  /** 肤色检测 R 通道下限 */
  SKIN_R_MIN: 95,
  /** 肤色检测 G 通道下限 */
  SKIN_G_MIN: 40,
  /** 肤色检测 B 通道下限 */
  SKIN_B_MIN: 20,
  /** 肤色检测 RG 最小差值 */
  SKIN_RG_MIN_DIFF: 15,
} as const;

// ── 编辑器参数 ──
export const EDITOR = {
  /** 撤销历史最大步数 */
  MAX_HISTORY_STEPS: 50,
} as const;

// ── AI / ONNX ──
export const AI = {
  /** ONNX 推理默认线程数 (0 = 自动检测) */
  ONNX_DEFAULT_THREADS: 0,
  /** MobileNet 输入尺寸 */
  MOBILENET_INPUT_SIZE: 224,
  /** 模拟推理延迟 (毫秒) */
  MOCK_INFERENCE_DELAY_MS: 600,
} as const;

// ── 缩略图 ──
export const THUMBNAIL = {
  /** 默认最大边长 */
  DEFAULT_MAX_SIDE: 256,
  /** JPEG 质量 */
  JPEG_QUALITY: 80,
} as const;
