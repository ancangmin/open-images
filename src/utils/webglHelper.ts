// ============================================
// 智绘 — WebGL 2 图像渲染引擎辅助库
// 包含 16 滤镜、曲线、HSL 和 GPU TPS 变形着色器
// ============================================

/** 顶点着色器：基础平铺渲染 */
export const VERTEX_SHADER_BASIC = `#version 300 es
layout(location = 0) in vec2 a_position;   // 原始顶点，范围 [0.0, 1.0]
layout(location = 1) in vec2 a_texCoord;   // 纹理坐标

out vec2 v_texCoord;
uniform mat3 u_transform;                 // 翻转和旋转 3x3 仿射矩阵
uniform vec2 u_cropOffset;
uniform vec2 u_cropScale;

void main() {
    vec3 pos = u_transform * vec3(a_position, 1.0);
    gl_Position = vec4(pos.xy * 2.0 - 1.0, 0.0, 1.0);
    v_texCoord = a_texCoord * u_cropScale + u_cropOffset;
}
`;

/** 顶点着色器：GPU 端薄板样条形变 (TPS) 渲染 */
export const VERTEX_SHADER_TPS = `#version 300 es
layout(location = 0) in vec2 a_position;   // 细分网格顶点，范围 [0.0, 1.0]
layout(location = 1) in vec2 a_texCoord;

out vec2 v_texCoord;

// TPS 形变 Uniform
uniform vec2 u_ctrlPoints[32];            // 控制点原始坐标
uniform vec2 u_tpsWeights[32];            // TPS 变形权重矩阵 W
uniform vec3 u_affineX;                   // 仿射X项系数 [a_x, b_x, c_x]
uniform vec3 u_affineY;                   // 仿射Y项系数 [a_y, b_y, c_y]
uniform int u_numCtrlPoints;              // 实际控制点数量 (最大 32)
uniform mat3 u_transform;                 // 翻转和旋转 3x3 仿射矩阵
uniform vec2 u_cropOffset;
uniform vec2 u_cropScale;

// TPS 核函数 U(r) = r^2 * log(r^2)
float tpsKernel(vec2 p1, vec2 p2) {
    float r2 = dot(p1 - p2, p1 - p2);
    if (r2 < 1e-6) return 0.0;
    return r2 * log(r2 + 1e-8);
}

vec2 computeTPSDeformation(vec2 p) {
    vec2 displacement = vec2(0.0);
    for (int i = 0; i < u_numCtrlPoints; i++) {
        float u = tpsKernel(p, u_ctrlPoints[i]);
        displacement += u_tpsWeights[i] * u;
    }
    displacement.x += u_affineX.x * p.x + u_affineX.y * p.y + u_affineX.z;
    displacement.y += u_affineY.x * p.x + u_affineY.y * p.y + u_affineY.z;
    return p + displacement;
}

void main() {
    vec2 deformed = computeTPSDeformation(a_position);
    vec2 cropped = (deformed - u_cropOffset) / u_cropScale;
    vec3 pos = u_transform * vec3(cropped, 1.0);
    gl_Position = vec4(pos.xy * 2.0 - 1.0, 0.0, 1.0);
    v_texCoord = a_texCoord;
}
`;

/** 片段着色器：16 滤镜 + 8 色 HSL + RGB 四通道曲线单 Pass 合并渲染 */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 outColor;

uniform sampler2D u_image;
uniform sampler2D u_curveTex;
uniform bool u_useCurve;

// 16 滤镜 Uniforms
uniform float u_brightness;   // -1.0 ~ 1.0
uniform float u_contrast;     // -1.0 ~ 1.0
uniform float u_saturation;   // -1.0 ~ 1.0
uniform float u_sepia;        // 0.0 ~ 1.0
uniform float u_exposure;     // -2.0 ~ 2.0
uniform float u_temperature;  // -1.0 ~ 1.0
uniform float u_tint;         // -1.0 ~ 1.0
uniform float u_highlights;   // -1.0 ~ 1.0
uniform float u_shadows;      // -1.0 ~ 1.0
uniform float u_whites;       // -1.0 ~ 1.0
uniform float u_blacks;       // -1.0 ~ 1.0
uniform float u_clarity;      // -1.0 ~ 1.0
uniform float u_sharpness;    // 0.0 ~ 1.0
uniform float u_vignette;     // -1.0 ~ 1.0
uniform float u_grain;        // 0.0 ~ 1.0
uniform float u_dehaze;       // -1.0 ~ 1.0

// HSL 独立控制: 8 色相的 [HueOffset, SatOffset, LightOffset]
uniform vec3 u_hslParams[8];

// RGB 转 HSL
vec3 rgb2hsl(vec3 color) {
    float r = color.r;
    float g = color.g;
    float b = color.b;
    float maxVal = max(r, max(g, b));
    float minVal = min(r, min(g, b));
    float h = 0.0;
    float s = 0.0;
    float l = (maxVal + minVal) * 0.5;

    if (maxVal != minVal) {
        float d = maxVal - minVal;
        s = l > 0.5 ? d / (2.0 - maxVal - minVal) : d / (maxVal + minVal);
        if (maxVal == r) {
            h = (g - b) / d + (g < b ? 6.0 : 0.0);
        } else if (maxVal == g) {
            h = (b - r) / d + 2.0;
        } else if (maxVal == b) {
            h = (r - g) / d + 4.0;
        }
        h /= 6.0;
    }
    return vec3(h, s, l);
}

float hue2rgb(float p, float q, float t) {
    if (t < 0.0) t += 1.0;
    if (t > 1.0) t -= 1.0;
    if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
    if (t < 1.0 / 2.0) return q;
    if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
    return p;
}

// HSL 转 RGB
vec3 hsl2rgb(vec3 hsl) {
    float h = hsl.x;
    float s = hsl.y;
    float l = hsl.z;
    if (s == 0.0) {
        return vec3(l);
    }
    float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
    float p = 2.0 * l - q;
    return vec3(
        hue2rgb(p, q, h + 1.0 / 3.0),
        hue2rgb(p, q, h),
        hue2rgb(p, q, h - 1.0 / 3.0)
    );
}

// HSL 色彩空间映射调整
vec3 applyHSLAdjustments(vec3 color) {
    vec3 hsl = rgb2hsl(color);
    float hueDegree = hsl.x * 360.0;

    vec3 adjust = vec3(0.0);
    float centers[8] = float[](0.0, 30.0, 60.0, 120.0, 185.0, 235.0, 290.0, 330.0);
    float halfWidths[8] = float[](25.0, 20.0, 20.0, 50.0, 30.0, 40.0, 35.0, 25.0);

    for (int i = 0; i < 8; i++) {
        float diff = abs(hueDegree - centers[i]);
        if (diff > 180.0) diff = 360.0 - diff;
        if (diff < halfWidths[i]) {
            float weight = smoothstep(1.0, 0.0, diff / halfWidths[i]);
            adjust += u_hslParams[i] * weight;
        }
    }

    // 应用偏移
    hsl.x = fract(hsl.x + adjust.x / 360.0);
    hsl.y = clamp(hsl.y * (1.0 + adjust.y / 100.0), 0.0, 1.0);
    // 明度偏移根据当前明度平滑混合
    hsl.z = clamp(hsl.z + (adjust.z / 100.0) * (adjust.z > 0.0 ? (1.0 - hsl.z) : hsl.z), 0.0, 1.0);

    return hsl2rgb(hsl);
}

// 曝光与温调
vec3 adjustTemperature(vec3 color, float temp, float tint) {
    color.r += temp * 0.15;
    color.b -= temp * 0.15;
    color.g += tint * 0.08;
    return clamp(color, 0.0, 1.0);
}

vec3 adjustContrast(vec3 color, float contrast) {
    return clamp((color - 0.5) * (1.0 + contrast) + 0.5, 0.0, 1.0);
}

vec3 adjustSaturation(vec3 color, float saturation) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    return clamp(mix(vec3(luma), color, 1.0 + saturation), 0.0, 1.0);
}

vec3 adjustExposure(vec3 color, float exposure) {
    return clamp(color * pow(2.0, exposure), 0.0, 1.0);
}

// 高光阴影白场黑场调节
vec3 adjustHighlightsShadows(vec3 color, float highlights, float shadows, float whites, float blacks) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    float shadowMask = 1.0 - smoothstep(0.0, 0.45, luma);
    float highlightMask = smoothstep(0.55, 1.0, luma);
    float whiteMask = smoothstep(0.75, 1.0, luma);
    float blackMask = 1.0 - smoothstep(0.0, 0.25, luma);

    color += color * shadows * shadowMask * 0.4;
    color += (1.0 - color) * highlights * highlightMask * 0.3;
    color += (1.0 - color) * whites * whiteMask * 0.2;
    color += color * blacks * blackMask * 0.2;
    return clamp(color, 0.0, 1.0);
}

// 高性能单 Pass 去雾与清晰度模拟
vec3 adjustClarityDehaze(vec3 color, float clarity, float dehaze) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    if (dehaze != 0.0) {
        float minVal = min(color.r, min(color.g, color.b));
        float factor = 1.0 - dehaze * 0.5 * (1.0 - minVal);
        color = (color - dehaze * 0.15 * (1.0 - luma)) / max(factor, 0.01);
    }
    if (clarity != 0.0) {
        float edge = abs(luma - 0.5);
        float factor = 1.0 + clarity * 0.3 * (1.0 - edge * 2.0);
        color = (color - 0.5) * factor + 0.5;
    }
    return clamp(color, 0.0, 1.0);
}

// RGB 与 R/G/B/RGB 独立曲线映射
vec3 applyCurves(vec3 color, sampler2D curveTex) {
    float rMapped = texture(curveTex, vec2(color.r * (255.0 / 256.0) + (0.5 / 256.0), 0.5)).r;
    float gMapped = texture(curveTex, vec2(color.g * (255.0 / 256.0) + (0.5 / 256.0), 0.5)).g;
    float bMapped = texture(curveTex, vec2(color.b * (255.0 / 256.0) + (0.5 / 256.0), 0.5)).b;

    vec3 mapped = vec3(rMapped, gMapped, bMapped);
    mapped.r = texture(curveTex, vec2(mapped.r * (255.0 / 256.0) + (0.5 / 256.0), 0.5)).a;
    mapped.g = texture(curveTex, vec2(mapped.g * (255.0 / 256.0) + (0.5 / 256.0), 0.5)).a;
    mapped.b = texture(curveTex, vec2(mapped.b * (255.0 / 256.0) + (0.5 / 256.0), 0.5)).a;
    return clamp(mapped, 0.0, 1.0);
}

// 快速低消耗随机噪点
float randomNoise(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
    vec4 texel = texture(u_image, v_texCoord);
    vec3 color = texel.rgb;

    // 1. 基础调色
    color = adjustExposure(color, u_exposure);
    color = adjustTemperature(color, u_temperature, u_tint);
    color = clamp(color + vec3(u_brightness * 0.5), 0.0, 1.0);
    color = adjustHighlightsShadows(color, u_highlights, u_shadows, u_whites, u_blacks);
    color = adjustContrast(color, u_contrast);
    color = adjustSaturation(color, u_saturation);
    color = adjustClarityDehaze(color, u_clarity, u_dehaze);

    // 2. 独立 HSL 色彩微调
    color = applyHSLAdjustments(color);

    // 3. 应用 RGB 四通道曲线
    if (u_useCurve) {
        color = applyCurves(color, u_curveTex);
    }

    // 4. 复古滤镜融合 (Sepia)
    if (u_sepia > 0.0) {
        vec3 sepiaColor = vec3(
            dot(color, vec3(0.393, 0.769, 0.189)),
            dot(color, vec3(0.349, 0.686, 0.168)),
            dot(color, vec3(0.272, 0.534, 0.131))
        );
        color = mix(color, sepiaColor, u_sepia);
    }

    // 5. 颗粒 (Grain)
    if (u_grain > 0.0) {
        float noise = (randomNoise(v_texCoord) - 0.5) * u_grain * 0.15;
        color += vec3(noise);
    }

    // 6. 暗角 (Vignette)
    if (u_vignette != 0.0) {
        float d = distance(v_texCoord, vec2(0.5, 0.5));
        float vignette = smoothstep(0.8, 0.5 - u_vignette * 0.3, d);
        color *= mix(1.0, vignette, clamp(abs(u_vignette), 0.0, 1.0));
    }

    outColor = vec4(clamp(color, 0.0, 1.0), texel.a);
}
`;

/** 编译着色器对象 */
export function compileShader(gl: WebGL2RenderingContext, source: string, type: number): WebGLShader {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('无法创建 Shader 对象');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('着色器编译失败: ' + log);
    }
    return shader;
}

/** 创建 WebGL 程序 */
export function createProgram(
    gl: WebGL2RenderingContext,
    vsSource: string,
    fsSource: string
): WebGLProgram {
    const vs = compileShader(gl, vsSource, gl.VERTEX_SHADER);
    const fs = compileShader(gl, fsSource, gl.FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!program) throw new Error('无法创建 Program 对象');
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error('程序链接失败: ' + log);
    }
    return program;
}

/** 极速上传/绑定一维 256x1 曲线纹理 */
export function updateCurveTexture(
    gl: WebGL2RenderingContext,
    texture: WebGLTexture,
    rData: Uint8Array,
    gData: Uint8Array,
    bData: Uint8Array,
    rgbData: Uint8Array
) {
    const pixels = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) {
        pixels[i * 4] = rData[i];     // Red Channel Mapping
        pixels[i * 4 + 1] = gData[i]; // Green Channel Mapping
        pixels[i * 4 + 2] = bData[i]; // Blue Channel Mapping
        pixels[i * 4 + 3] = rgbData[i]; // Master RGB Channel Mapping
    }
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        256,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels
    );
}

/** 计算翻转、旋转等 2D 仿射变换矩阵（3x3，按顶点 [0, 1] 空间平移和缩放） */
export function calculateTransformMatrix(
    rotateAngle: number,
    flipX: number,
    flipY: number
): Float32Array {
    // 默认在 [0, 1] 空间内的中心变换：
    // 1. 平移至中心 (-0.5, -0.5)
    // 2. 旋转、缩放(翻转)
    // 3. 平移回原位 (+0.5, +0.5)

    const rad = (rotateAngle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // 仿射变换复合矩阵
    // M = T(0.5, 0.5) * R(rad) * S(flipX, flipY) * T(-0.5, -0.5)
    
    // T(-0.5, -0.5)
    // [ 1  0 -0.5 ]
    // [ 0  1 -0.5 ]
    // [ 0  0  1   ]
    
    // S(flipX, flipY)
    // [ fx  0  0  ]
    // [  0 fy  0  ]
    // [  0  0  1  ]
    
    // R(rad)
    // [ cos -sin 0 ]
    // [ sin  cos 0 ]
    // [  0    0  1 ]
    
    // T(0.5, 0.5)
    // [ 1  0  0.5 ]
    // [ 0  1  0.5 ]
    // [ 0  0  1   ]

    // 乘法组合所得最终系数如下（行主序）：
    const a = flipX * cos;
    const b = -flipY * sin;
    const tx = -0.5 * flipX * cos + 0.5 * flipY * sin + 0.5;

    const c = flipX * sin;
    const d = flipY * cos;
    const ty = -0.5 * flipX * sin - 0.5 * flipY * cos + 0.5;

    // WebGL 接收的是列主序矩阵 Float32Array (3x3)
    return new Float32Array([
        a,  c,  0, // 第一列
        b,  d,  0, // 第二列
        tx, ty, 1  // 第三列
    ]);
}
