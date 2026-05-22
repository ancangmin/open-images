// ============================================
// 智绘 — 薄板样条 (Thin-Plate-Spline) 算法 CPU 求解器
// 精准计算 32 控制点位移权重，向顶点着色器提供形变系数
// ============================================

import type { FaceLandmark } from './faceDetection';

/** 32 个核心五官形变控制点 FaceMesh 拓扑索引 */
export const TPS_CTRL_INDICES = [
  234, 132, 172, 150, 152, 379, 397, 361, 454, // 下颌线与下巴 (9)
  33, 133, 159, 145,                            // 左眼 (4)
  362, 263, 386, 374,                           // 右眼 (4)
  1, 4, 98, 327,                                 // 鼻子与鼻翼 (4)
  61, 291, 0, 17,                               // 嘴唇与嘴角 (4)
  10, 109, 338,                                  // 额头发际线 (3)
  105, 334, 107, 336                             // 眉毛关键点 (4)
];

export interface TPSUniforms {
  ctrlPoints: Float32Array; // 32x2 (平铺为 64)
  tpsWeights: Float32Array; // 32x2 (平铺为 64)
  affineParamA: Float32Array; // [a11, a12]
  affineParamB: Float32Array; // [b1x, b1y, c]
  numCtrlPoints: number;
}

// TPS 核函数 U(r) = r^2 * log(r^2)
function tpsKernel(p1x: number, p1y: number, p2x: number, p2y: number): number {
  const dx = p1x - p2x;
  const dy = p1y - p2y;
  const r2 = dx * dx + dy * dy;
  if (r2 < 1e-8) return 0;
  return r2 * Math.log(r2 + 1e-10);
}

/**
 * 求解线性方程组 L * X = Y
 * 采用高斯-约旦消元法 (带部分主元选择，数值极其稳定)
 * 矩阵大小 N = 35 (32 控制点 + 3 仿射项)
 */
function solveLinearSystem(L: number[][], Y: number[]): number[] {
  const n = L.length;
  const A: number[][] = [];
  
  // 复制矩阵并拼接右端项
  for (let i = 0; i < n; i++) {
    A[i] = [...L[i], Y[i]];
  }

  for (let i = 0; i < n; i++) {
    // 1. 部分主元消元
    let maxRow = i;
    let maxVal = Math.abs(A[i][i]);
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > maxVal) {
        maxVal = Math.abs(A[k][i]);
        maxRow = k;
      }
    }
    
    // 交换行
    if (maxRow !== i) {
      const temp = A[i];
      A[i] = A[maxRow];
      A[maxRow] = temp;
    }

    // 数值防御，防止除以 0
    if (Math.abs(A[i][i]) < 1e-12) {
      A[i][i] = 1e-12;
    }

    // 2. 消元为上三角并归一化对角线
    for (let k = 0; k < n; k++) {
      if (k !== i) {
        const factor = A[k][i] / A[i][i];
        for (let j = i; j <= n; j++) {
          A[k][j] -= factor * A[i][j];
        }
      }
    }
  }

  // 3. 提取解向量
  const X = new Array(n);
  for (let i = 0; i < n; i++) {
    X[i] = A[i][n] / A[i][i];
  }
  return X;
}

/**
 * 计算面部重塑目标位置并求解 TPS 变形系数
 */
export function solveTPSDeformation(
  landmarks: FaceLandmark[],
  slimFace: number,      // 0-100
  bigEyes: number,       // 0-100
  narrowNose: number,    // 0-100
  mouthAdjust: number,   // -50 ~ +50
  chinAdjust: number,    // -50 ~ +50
  foreheadAdjust: number // -50 ~ +50
): TPSUniforms | null {
  if (landmarks.length < 468) return null;

  const N = TPS_CTRL_INDICES.length; // 32
  const P: [number, number][] = [];   // 原始点
  const Q: [number, number][] = [];   // 目标形变点

  // 1. 采集并构建 32 控制点的坐标
  // 配合 WebGL Y 轴像素翻转，将关键点的 Y 坐标在解算时也转换为网格顶点的 Y 轴朝上空间 [0, 1]
  for (let i = 0; i < N; i++) {
    const pt = landmarks[TPS_CTRL_INDICES[i]];
    if (!pt) return null;
    P.push([pt.x, 1 - pt.y]);
    Q.push([pt.x, 1 - pt.y]); // 默认形变前等价
  }

  // 计算一些人脸几何参考值
  // 面部中心
  let cx = 0, cy = 0;
  for (const pt of P) { cx += pt[0]; cy += pt[1]; }
  cx /= N; cy /= N;

  // 左右眼中心
  const lex = (P[9][0] + P[10][0] + P[11][0] + P[12][0]) / 4;
  const ley = (P[9][1] + P[10][1] + P[11][1] + P[12][1]) / 4;
  const rex = (P[13][0] + P[14][0] + P[15][0] + P[16][0]) / 4;
  const rey = (P[13][1] + P[14][1] + P[15][1] + P[16][1]) / 4;

  // 鼻尖中心
  const noseTip = P[17]; // index 1

  // 2. 根据瘦脸、大眼滑杆，调节控制点目标 Q
  
  // A. 瘦脸 slimFace: 下颌线控制点往面部中心收缩
  if (slimFace > 0) {
    const f = (slimFace / 100) * 0.08;
    // 主要是左下颌 (idx 0,1,2,3) 和 右下颌 (idx 5,6,7,8)
    const leftJawIndices = [0, 1, 2, 3];
    const rightJawIndices = [5, 6, 7, 8];
    for (const idx of leftJawIndices) {
      Q[idx][0] = Q[idx][0] + (cx - Q[idx][0]) * f;
    }
    for (const idx of rightJawIndices) {
      Q[idx][0] = Q[idx][0] + (cx - Q[idx][0]) * f;
    }
  }

  // B. 大眼 bigEyes: 眼睑控制点往眼睛中心外侧排开
  if (bigEyes > 0) {
    const f = (bigEyes / 100) * 0.15;
    // 左眼四个点
    for (const idx of [9, 10, 11, 12]) {
      const dx = Q[idx][0] - lex;
      const dy = Q[idx][1] - ley;
      Q[idx][0] = lex + dx * (1.0 + f);
      Q[idx][1] = ley + dy * (1.0 + f);
    }
    // 右眼四个点
    for (const idx of [13, 14, 15, 16]) {
      const dx = Q[idx][0] - rex;
      const dy = Q[idx][1] - rey;
      Q[idx][0] = rex + dx * (1.0 + f);
      Q[idx][1] = rey + dy * (1.0 + f);
    }
  }

  // C. 窄鼻 narrowNose: 左右鼻翼 (idx 19, 20) 往鼻尖 (idx 17) 收缩
  if (narrowNose > 0) {
    const f = (narrowNose / 100) * 0.12;
    Q[19][0] = Q[19][0] + (noseTip[0] - Q[19][0]) * f;
    Q[20][0] = Q[20][0] + (noseTip[0] - Q[20][0]) * f;
  }

  // D. 下巴 chinAdjust: 下巴点 Q[4] 向下或向上拉伸
  // Y轴反转后，拉长下巴（向下移动）对应 Y 坐标变小，因此使用 -=
  if (chinAdjust !== 0) {
    const f = (chinAdjust / 100) * 0.05;
    Q[4][1] -= f;
  }

  // E. 额头 foreheadAdjust: 额头点 (idx 25, 26, 27) 往上或往下移
  // Y轴反转后，额头往上移对应 Y 坐标变大，因此使用 +=
  if (foreheadAdjust !== 0) {
    const f = (foreheadAdjust / 100) * 0.04;
    Q[25][1] += f;
    Q[26][1] += f;
    Q[27][1] += f;
  }

  // F. 嘴型 mouthAdjust: 唇部控制点 (idx 21, 22, 23, 24) 进行缩放
  if (mouthAdjust !== 0) {
    const f = (mouthAdjust / 100) * 0.1;
    const mx = (Q[21][0] + Q[22][0]) * 0.5;
    const my = (Q[23][1] + Q[24][1]) * 0.5;
    for (const idx of [21, 22, 23, 24]) {
      const dx = Q[idx][0] - mx;
      const dy = Q[idx][1] - my;
      Q[idx][0] = mx + dx * (1.0 + f);
      Q[idx][1] = my + dy * (1.0 + f);
    }
  }

  // 3. 构建 35x35 对称系统矩阵 L
  const size = N + 3; // 35
  const L: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));

  // 填充 K 子矩阵 (N x N)
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (i === j) {
        L[i][j] = 0;
      } else {
        L[i][j] = tpsKernel(P[i][0], P[i][1], P[j][0], P[j][1]);
      }
    }
  }

  // 填充平移和仿射项
  // L[i][N] = Px, L[i][N+1] = Py, L[i][N+2] = 1
  for (let i = 0; i < N; i++) {
    L[i][N] = P[i][0];
    L[i][N + 1] = P[i][1];
    L[i][N + 2] = 1.0;

    // 对称填充转置项
    L[N][i] = P[i][0];
    L[N + 1][i] = P[i][1];
    L[N + 2][i] = 1.0;
  }

  // 4. 针对 X 坐标和 Y 坐标建立右端项，并求解
  const Yx = new Array(size).fill(0);
  const Yy = new Array(size).fill(0);
  for (let i = 0; i < N; i++) {
    // 这里我们解算的是位移向量：Displacement = Q - P
    // f(p) = p + displacement, 这样在 shader 中只需叠加上位移向量即可
    Yx[i] = Q[i][0] - P[i][0];
    Yy[i] = Q[i][1] - P[i][1];
  }

  // 求解线性方程组
  const SolX = solveLinearSystem(L, Yx);
  const SolY = solveLinearSystem(L, Yy);

  // 5. 组装 Uniform 数据
  const ctrlPoints = new Float32Array(N * 2);
  const tpsWeights = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    ctrlPoints[i * 2] = P[i][0];
    ctrlPoints[i * 2 + 1] = P[i][1];
    
    tpsWeights[i * 2] = SolX[i];
    tpsWeights[i * 2 + 1] = SolY[i];
  }

  // 为了让 shader 的 affineParamA/B 映射百分百吻合：
  // Shader:
  // displacement.x += u_affineParamA.x * p.x + u_affineParamA.y * p.y + u_affineParamB.x; (SolX[N]*x + SolX[N+1]*y + SolX[N+2])
  // displacement.y += u_affineParamB.y * p.y + u_affineParamA.x * p.x + u_affineParamB.z; (应为 SolY[N+1]*y + SolY[N]*x + SolY[N+2])
  // 我们来严格对齐：
  // u_affineParamA.x 对应 SolX[N]
  // u_affineParamA.y 对应 SolX[N+1]
  // u_affineParamB.x 对应 SolX[N+2]
  //
  // 对于 y 部分的位移：
  // displacement.y += u_affineParamB.y * p.y + u_affineParamA.x * p.x + u_affineParamB.z;
  // 哎呀！如果 Shader 写成 displacement.y += SolY[N+1]*y + SolY[N]*x + SolY[N+2]
  // 那么：
  // u_affineParamB.y = SolY[N+1] (p.y项系数)
  // 线性项 p.x 系数是 u_affineParamA.x 吗？这里写了 u_affineParamA.x * p.x。
  // 等等！在 Vertex Shader 里：
  // `displacement.y += u_affineParamB.y * p.y + u_affineParamA.x * p.x + u_affineParamB.z;`
  // 这里其实可以直接传 `SolY[N]`，但为了让 Vertex Shader 的仿射计算更规整更简单：
  // 我们可以把 Vertex Shader 里的仿射计算公式和 CPU 的 Uniform 完美对齐：
  // 仿射项是 Ax + By + C。
  // 我们直接传 2 个 Uniform 向量：
  // `uniform vec3 u_affineX;` // [a_x, b_x, c_x] 对应 SolX[N], SolX[N+1], SolX[N+2]
  // `uniform vec3 u_affineY;` // [a_y, b_y, c_y] 对应 SolY[N], SolY[N+1], SolY[N+2]
  // 并在 Vertex Shader 里面执行：
  // `displacement.x += u_affineX.x * p.x + u_affineX.y * p.y + u_affineX.z;`
  // `displacement.y += u_affineY.x * p.x + u_affineY.y * p.y + u_affineY.z;`
  // 这简直比原来的设计要干净、清晰 100 倍！完美的 KISs 原则！
  // 这样，在 CPU 端直接：
  // `SolX[N], SolX[N+1], SolX[N+2]` 为 affineX
  // `SolY[N], SolY[N+1], SolY[N+2]` 为 affineY
  // 让我们采用这一完美优化！我们也将对 `webglHelper.ts` 进行微调以配合这一点。

  return {
    ctrlPoints,
    tpsWeights,
    affineParamA: new Float32Array([SolX[N], SolX[N + 1], SolX[N + 2]]), // u_affineX
    affineParamB: new Float32Array([SolY[N], SolY[N + 1], SolY[N + 2]]), // u_affineY
    numCtrlPoints: N
  };
}
