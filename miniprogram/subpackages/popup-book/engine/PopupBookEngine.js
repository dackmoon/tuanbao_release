/**
 * 星光绘本屋 · 微信小程序原生 WebGL 1.0 3D 立体绘本引擎
 * - 零第三方 3D 框架依赖，专为移动端 60fps 与竖屏构图优化
 * - 3D 精装硬壳书 + 18 段柔性弧拱翻页 + 严格三段式多层纸雕弹窗
 * - 双表情角色切换、魔咒变身、鼠王击退、金色星光引导环、GPU 萤火虫/星尘/飘雪粒子
 */

const {
  createMat4,
  mat4Perspective,
  mat4LookAt,
  mat4Multiply,
  mat4FromTRS,
  projectToScreen,
  clamp,
  lerp,
  easeOutCubic,
  easeInOutCubic,
  easeOutBack
} = require('./math3d');
const { getAssetAspect } = require('./artLoader');

const FRAG_PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

// 1. 通用纯色 / 渐变光照面片着色器（书桌、精装硬壳、水彩书页、柔性翻页纸页）
const SURFACE_VS = `
precision highp float;
uniform mat4 uMV;
uniform mat4 uProj;
attribute vec3 aPos;
attribute vec2 aUv;
varying vec2 vUv;
varying vec3 vLocal;
void main() {
  vUv = aUv;
  vLocal = aPos;
  gl_Position = uProj * uMV * vec4(aPos, 1.0);
}
`;

const SURFACE_FS = `
${FRAG_PRECISION}
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uMode;      // 0: 橡木桌暖光, 1: 书壳/厚度, 2: 奶油书页+水彩地绘+烫金框, 3: 柔性翻页纸页
uniform float uOpacity;
uniform float uLampGlow;
varying vec2 vUv;
varying vec3 vLocal;

void main() {
  vec3 col = mix(uColorA, uColorB, vUv.y);

  if (uMode < 0.5) {
    // 橡木书桌 + 台灯柔和聚光晕
    float dist = length((vUv - vec2(0.54, 0.48)) * vec2(1.15, 1.4));
    float spot = exp(-dist * dist * 2.1) * (0.36 + 0.52 * uLampGlow);
    float grain = sin(vUv.y * 120.0 + sin(vUv.x * 16.0) * 1.6) * 0.018;
    col = mix(uColorA, uColorB, clamp(spot, 0.0, 1.0)) + vec3(grain);
  } else if (uMode > 1.5 && uMode < 2.5) {
    // 书页：奶油纸底 + 中心水彩地绘晕染 + 中缝轻阴影 + 精致烫金边线
    float centerDist = length((vUv - vec2(0.5, 0.52)) * vec2(1.2, 1.25));
    float watercolor = 1.0 - smoothstep(0.08, 0.68, centerDist);
    col = mix(uColorA, uColorB, watercolor * 0.42);

    // 纸页微纹理与四角柔和烫金边
    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float borderLine = (1.0 - smoothstep(0.03, 0.036, edgeDist)) * smoothstep(0.018, 0.024, edgeDist);
    col = mix(col, vec3(0.86, 0.72, 0.44), borderLine * 0.52);

    // 靠近书脊一侧柔和书缝阴影
    float crease = 1.0 - smoothstep(0.0, 0.14, vUv.x);
    col *= (1.0 - crease * 0.22);
    col *= (0.86 + 0.16 * uLampGlow);
  } else if (uMode > 2.5) {
    // 柔性弯曲翻页纸页：弧顶微高光 + 纸边柔和阴影
    float archShade = 0.88 + 0.14 * sin(vUv.x * 3.14159);
    col = uColorA * archShade * (0.88 + 0.14 * uLampGlow);
  }

  gl_FragColor = vec4(col, uOpacity);
}
`;

// 2. 2.5D 纸雕立牌 & 竖立天空幕布着色器（支持云端透明 WebP 与无图水彩兜底）
const CARD_VS = `
precision highp float;
uniform mat4 uMV;
uniform mat4 uProj;
uniform vec2 uSize;
attribute vec2 aQuad; // x in [-0.5, 0.5], y in [0.0, 1.0]（底边贴地 y=0！）
varying vec2 vUv;
void main() {
  vUv = vec2(aQuad.x + 0.5, 1.0 - aQuad.y);
  vec3 pos = vec3(aQuad.x * uSize.x, aQuad.y * uSize.y, 0.0);
  gl_Position = uProj * uMV * vec4(pos, 1.0);
}
`;

const CARD_FS = `
${FRAG_PRECISION}
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec3 uFallbackColor;
uniform float uOpacity;
uniform float uHighlight;
uniform float uBrightness;
uniform float uIsBackdrop;
varying vec2 vUv;

void main() {
  if (uHasTex > 0.5) {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.08) discard;

    // 底部与书页接触处极轻微环境遮蔽，增强立体立牌扎实感
    float ao = mix(0.92, 1.0, smoothstep(0.0, 0.14, 1.0 - vUv.y));
    vec3 col = tex.rgb * uBrightness * ao;

    // 幕布边缘轻微奶油纸框感
    if (uIsBackdrop > 0.5) {
      float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float frame = 1.0 - smoothstep(0.008, 0.022, edge);
      col = mix(col, vec3(0.95, 0.91, 0.82), frame * 0.72);
    }

    // 互动聚焦时的柔和暖金高光
    col += vec3(0.24, 0.2, 0.1) * uHighlight;
    gl_FragColor = vec4(col, tex.a * uOpacity);
  } else {
    // 云端图片未就绪时的温润手绘卡纸兜底（绝不黑块）
    vec2 p = abs(vUv - vec2(0.5)) * 2.0;
    float edge = max(p.x, p.y);
    if (edge > 0.96) discard;
    float border = smoothstep(0.86, 0.95, edge);
    float inner = 0.88 + 0.12 * (1.0 - vUv.y);
    vec3 col = mix(uFallbackColor * inner, vec3(0.96, 0.92, 0.82), border);
    col += vec3(0.22, 0.18, 0.08) * uHighlight;
    gl_FragColor = vec4(col, 0.94 * uOpacity);
  }
}
`;

// 3. 金色星光引导环 & 树梢星光核着色器
const BEACON_VS = `
precision highp float;
uniform mat4 uMV;
uniform mat4 uProj;
uniform float uRadius;
attribute vec2 aCorner;
varying vec2 vUv;
void main() {
  vUv = aCorner;
  gl_Position = uProj * uMV * vec4(aCorner.x * uRadius, 0.0, aCorner.y * uRadius, 1.0);
}
`;

const BEACON_FS = `
${FRAG_PRECISION}
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float pulse = 0.76 + 0.24 * sin(uTime * 3.8);
  float ring = exp(-pow((d - 0.72) * 11.0, 2.0)) * 0.95;
  float inner = exp(-d * d * 5.0) * 0.32;
  float alpha = (ring + inner) * pulse * uOpacity;
  vec3 col = mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 0.98, 0.86), ring);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

// 4. GPU 环境魔法粒子 & 点击爆发星尘着色器（萤火虫 / 星尘 / 飘雪）
const PARTICLE_VS = `
precision highp float;
uniform mat4 uMV;
uniform mat4 uProj;
uniform float uPixelRatio;
attribute vec3 aPos;
attribute vec3 aColor;
attribute vec2 aMeta; // x: size, y: alpha
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = aColor;
  vAlpha = aMeta.y;
  vec4 mvPos = uMV * vec4(aPos, 1.0);
  gl_Position = uProj * mvPos;
  gl_PointSize = clamp(aMeta.x * uPixelRatio * (18.0 / max(0.25, -mvPos.z)), 2.0, 26.0);
}
`;

const PARTICLE_FS = `
${FRAG_PRECISION}
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);
  if (d > 0.5) discard;
  float core = exp(-d * d * 26.0);
  float halo = pow(max(0.0, 1.0 - d * 2.0), 2.2) * 0.55;
  float ray = (exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 7.0) + exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 7.0)) * 0.4;
  float a = clamp((core + halo + ray) * vAlpha, 0.0, 0.95);
  gl_FragColor = vec4(vColor + vec3(0.25) * core, a);
}
`;

function compileShader(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`PopupBook Shader 编译失败: ${info}`);
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`PopupBook Program 链接失败: ${info}`);
  }
  return prog;
}

class PopupBookEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true,
      powerPreference: 'high-performance'
    });
    if (!this.gl) {
      throw new Error('当前设备不支持 WebGL 渲染');
    }

    this.width = options.width || 375;
    this.height = options.height || 667;
    this.pixelRatio = clamp(options.pixelRatio || 1.5, 1, 1.75);
    this.lampOn = options.lampOn !== false;

    this.textures = new Map();
    this.buffers = [];
    this.programs = [];
    this.maxEnabledAttribs = 0;

    // 书籍与当前跨页运行时状态
    this.story = null;
    this.currentSpread = null;
    this.nextSpread = null;
    this.spreadItems = [];
    this.activeBeaconId = null;

    // 严格三段式翻页状态机：'idle' | 'closing' | 'turning' | 'opening'
    this.stagePhase = 'idle';
    this.phaseTime = 0;
    this.turnDirection = 1; // 1 = 下一页, -1 = 上一页
    this.turnProgress = 0;
    this.onTurnMidpoint = null;
    this.onTurnComplete = null;

    // 相机状态（右页立体舞台居中 + 竖屏自适应 + 特写推拉 + 手指视差）
    this.fov = 38;
    this.aspect = this.width / Math.max(1, this.height);
    this.overviewCam = this.computeOverviewCamera(this.aspect);
    this.camPos = this.overviewCam.pos.slice();
    this.targetCamPos = this.overviewCam.pos.slice();
    this.camLook = this.overviewCam.look.slice();
    this.targetCamLook = this.overviewCam.look.slice();
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.targetParallaxX = 0;
    this.targetParallaxY = 0;

    // 氛围色
    this.currentFloorA = [0.95, 0.92, 0.84];
    this.currentFloorB = [0.76, 0.68, 0.56];
    this.targetFloorB = [0.76, 0.68, 0.56];
    this.lampGlow = this.lampOn ? 1.0 : 0.28;

    // 粒子池（环境 48 颗 + 爆发 32 颗 = 80 颗）
    this.maxParticles = 80;
    this.particles = [];
    this.particlePosArr = new Float32Array(this.maxParticles * 3);
    this.particleColArr = new Float32Array(this.maxParticles * 3);
    this.particleMetaArr = new Float32Array(this.maxParticles * 2);
    this.initParticles();

    // 矩阵复用
    this.projMatrix = createMat4();
    this.viewMatrix = createMat4();
    this.vpMatrix = createMat4();
    this.modelMatrix = createMat4();
    this.mvMatrix = createMat4();

    // 帧循环
    this.running = false;
    this.rafId = null;
    this.lastMs = 0;
    this.elapsed = 0;

    this.resize(this.width, this.height, this.pixelRatio);
    this.initPrograms();
    this.initGeometries();
  }

  computeOverviewCamera(aspect) {
    // 横屏双跨页黄金机位（左页衬托羊皮纸故事卡，右页 100% 展示宏大 3D 立体纸雕舞台）
    if (aspect >= 1.15) {
      const wideFactor = clamp(1.95 / Math.max(aspect, 1.35), 0.94, 1.24);
      return {
        pos: [0.04, 0.36 * wideFactor, 0.74 * wideFactor],
        look: [0.04, 0.115, -0.02]
      };
    }
    // 竖屏兜底机位（若设备锁定无法横屏时仍完整入画）
    const distBoost = clamp(0.6 / Math.max(aspect, 0.42), 1.08, 1.44);
    return {
      pos: [0.228, 0.49 * distBoost, 0.96 * distBoost],
      look: [0.228, 0.02, -0.02]
    };
  }

  resize(width, height, pixelRatio) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = clamp(pixelRatio || this.pixelRatio, 1, 1.75);
    this.canvas.width = Math.floor(this.width * this.pixelRatio);
    this.canvas.height = Math.floor(this.height * this.pixelRatio);
    this.aspect = this.width / this.height;
    this.overviewCam = this.computeOverviewCamera(this.aspect);
    this.targetCamPos = this.overviewCam.pos.slice();
    this.targetCamLook = this.overviewCam.look.slice();
    this.camPos = this.overviewCam.pos.slice();
    this.camLook = this.overviewCam.look.slice();
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    mat4Perspective(this.projMatrix, this.fov, this.aspect, 0.05, 18.0);
  }

  trackBuf(data, usage) {
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    this.buffers.push(buf);
    return buf;
  }

  initPrograms() {
    const gl = this.gl;
    const surf = createProgram(gl, SURFACE_VS, SURFACE_FS);
    this.programs.push(surf);
    this.surfProg = {
      program: surf,
      a: { pos: gl.getAttribLocation(surf, 'aPos'), uv: gl.getAttribLocation(surf, 'aUv') },
      u: {
        mv: gl.getUniformLocation(surf, 'uMV'),
        proj: gl.getUniformLocation(surf, 'uProj'),
        colorA: gl.getUniformLocation(surf, 'uColorA'),
        colorB: gl.getUniformLocation(surf, 'uColorB'),
        mode: gl.getUniformLocation(surf, 'uMode'),
        opacity: gl.getUniformLocation(surf, 'uOpacity'),
        lampGlow: gl.getUniformLocation(surf, 'uLampGlow')
      }
    };

    const card = createProgram(gl, CARD_VS, CARD_FS);
    this.programs.push(card);
    this.cardProg = {
      program: card,
      a: { quad: gl.getAttribLocation(card, 'aQuad') },
      u: {
        mv: gl.getUniformLocation(card, 'uMV'),
        proj: gl.getUniformLocation(card, 'uProj'),
        size: gl.getUniformLocation(card, 'uSize'),
        tex: gl.getUniformLocation(card, 'uTex'),
        hasTex: gl.getUniformLocation(card, 'uHasTex'),
        fallbackColor: gl.getUniformLocation(card, 'uFallbackColor'),
        opacity: gl.getUniformLocation(card, 'uOpacity'),
        highlight: gl.getUniformLocation(card, 'uHighlight'),
        brightness: gl.getUniformLocation(card, 'uBrightness'),
        isBackdrop: gl.getUniformLocation(card, 'uIsBackdrop')
      }
    };

    const beacon = createProgram(gl, BEACON_VS, BEACON_FS);
    this.programs.push(beacon);
    this.beaconProg = {
      program: beacon,
      a: { corner: gl.getAttribLocation(beacon, 'aCorner') },
      u: {
        mv: gl.getUniformLocation(beacon, 'uMV'),
        proj: gl.getUniformLocation(beacon, 'uProj'),
        radius: gl.getUniformLocation(beacon, 'uRadius'),
        time: gl.getUniformLocation(beacon, 'uTime'),
        opacity: gl.getUniformLocation(beacon, 'uOpacity')
      }
    };

    const pt = createProgram(gl, PARTICLE_VS, PARTICLE_FS);
    this.programs.push(pt);
    this.particleProg = {
      program: pt,
      a: {
        pos: gl.getAttribLocation(pt, 'aPos'),
        color: gl.getAttribLocation(pt, 'aColor'),
        meta: gl.getAttribLocation(pt, 'aMeta')
      },
      u: {
        mv: gl.getUniformLocation(pt, 'uMV'),
        proj: gl.getUniformLocation(pt, 'uProj'),
        pixelRatio: gl.getUniformLocation(pt, 'uPixelRatio')
      }
    };
  }

  initGeometries() {
    const gl = this.gl;

    // 水平平面工厂（用于桌面、书壳、左右纸页；flipU=true 让左页的 u=0 对齐中缝书脊）
    const makeFlatPlane = (x0, x1, z0, z1, y, flipU = false) => {
      const pos = new Float32Array([
        x0, y, z0, x1, y, z0, x0, y, z1,
        x0, y, z1, x1, y, z0, x1, y, z1
      ]);
      const uL = flipU ? 1 : 0;
      const uR = flipU ? 0 : 1;
      const uv = new Float32Array([
        uL, 0, uR, 0, uL, 1,
        uL, 1, uR, 0, uR, 1
      ]);
      return { posBuf: this.trackBuf(pos), uvBuf: this.trackBuf(uv), count: 6 };
    };

    // 书桌台面
    this.deskGeo = makeFlatPlane(-2.2, 2.6, -1.6, 1.6, -0.028);
    // 精装硬壳书封底（覆盖左右两页略出边距）
    this.coverGeo = makeFlatPlane(-0.49, 0.49, -0.295, 0.295, -0.014);
    // 书页叠层侧边阴影厚度
    this.blockGeo = makeFlatPlane(-0.465, 0.465, -0.275, 0.275, -0.006);
    // 左页奶油棉纸（u=0 贴近中缝，书脊阴影对称汇聚）
    this.leftPageGeo = makeFlatPlane(-0.455, -0.002, -0.265, 0.265, 0.0, true);
    // 右页水彩地绘纸面（X∈[0.002, 0.455]，中心 X = 0.228）
    this.rightPageGeo = makeFlatPlane(0.002, 0.455, -0.265, 0.265, 0.0);
    // 中缝丝带书签
    this.ribbonGeo = makeFlatPlane(-0.012, 0.012, 0.24, 0.34, -0.002);

    // 柔性弧拱翻页动态网格（18 段弯曲）
    this.turnSegments = 18;
    const turnVerts = this.turnSegments * 6;
    this.turnPosArr = new Float32Array(turnVerts * 3);
    this.turnUvArr = new Float32Array(turnVerts * 2);
    for (let i = 0; i < this.turnSegments; i++) {
      const u0 = i / this.turnSegments;
      const u1 = (i + 1) / this.turnSegments;
      const base = i * 12;
      this.turnUvArr[base] = u0; this.turnUvArr[base + 1] = 0;
      this.turnUvArr[base + 2] = u1; this.turnUvArr[base + 3] = 0;
      this.turnUvArr[base + 4] = u0; this.turnUvArr[base + 5] = 1;
      this.turnUvArr[base + 6] = u0; this.turnUvArr[base + 7] = 1;
      this.turnUvArr[base + 8] = u1; this.turnUvArr[base + 9] = 0;
      this.turnUvArr[base + 10] = u1; this.turnUvArr[base + 11] = 1;
    }
    this.turnPosBuf = this.trackBuf(this.turnPosArr, gl.DYNAMIC_DRAW);
    this.turnUvBuf = this.trackBuf(this.turnUvArr, gl.STATIC_DRAW);
    this.turnVertCount = turnVerts;

    // 竖立立牌 Quad（底边对齐 y=0，X∈[-0.5, 0.5], Y∈[0, 1]）
    const cardQuad = new Float32Array([
      -0.5, 0, 0.5, 0, -0.5, 1,
      -0.5, 1, 0.5, 0, 0.5, 1
    ]);
    this.cardQuadBuf = this.trackBuf(cardQuad);

    // 引导光环水平 Quad
    const beaconQuad = new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]);
    this.beaconQuadBuf = this.trackBuf(beaconQuad);

    // 动态粒子 VBO
    this.particlePosBuf = this.trackBuf(this.particlePosArr, gl.DYNAMIC_DRAW);
    this.particleColBuf = this.trackBuf(this.particleColArr, gl.DYNAMIC_DRAW);
    this.particleMetaBuf = this.trackBuf(this.particleMetaArr, gl.DYNAMIC_DRAW);
  }

  initParticles() {
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      const isAmbient = i < 48;
      this.particles.push({
        isAmbient,
        active: isAmbient,
        x: 0.228 + (Math.random() - 0.5) * 0.46,
        y: 0.03 + Math.random() * 0.28,
        z: (Math.random() - 0.5) * 0.36,
        vx: (Math.random() - 0.5) * 0.02,
        vy: 0.015 + Math.random() * 0.02,
        vz: (Math.random() - 0.5) * 0.015,
        life: Math.random(),
        maxLife: 1.5 + Math.random() * 2.0,
        phase: Math.random() * Math.PI * 2,
        size: 3.0 + Math.random() * 4.5,
        color: [1.0, 0.92, 0.68]
      });
    }
  }

  bindAttribs(bindings) {
    const gl = this.gl;
    const used = new Set();
    for (let i = 0; i < bindings.length; i++) {
      const b = bindings[i];
      if (b.loc < 0) continue;
      used.add(b.loc);
      if (b.loc + 1 > this.maxEnabledAttribs) {
        this.maxEnabledAttribs = b.loc + 1;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      gl.enableVertexAttribArray(b.loc);
      gl.vertexAttribPointer(b.loc, b.size, gl.FLOAT, false, 0, 0);
    }
    for (let loc = 0; loc < this.maxEnabledAttribs; loc++) {
      if (!used.has(loc)) gl.disableVertexAttribArray(loc);
    }
  }

  getTextureMap() {
    return this.textures;
  }

  setLampOn(on) {
    this.lampOn = Boolean(on);
  }

  /** 打开一本绘本并弹出第一页 */
  openBook(story, spreadIndex = 0) {
    this.story = story;
    const spread = story.spreads[spreadIndex] || story.spreads[0];
    this.buildSpreadRuntime(spread);
    this.stagePhase = 'opening';
    this.phaseTime = 0;
    this.resetCamera();
  }

  /** 严格三段式翻页：收拢旧立体物 → 柔性弯曲翻页 → 弹性立起新立体物 */
  transitionToSpread(spread, direction = 1, onMidpoint, onComplete) {
    this.nextSpread = spread;
    this.turnDirection = direction >= 0 ? 1 : -1;
    this.onTurnMidpoint = onMidpoint || null;
    this.onTurnComplete = onComplete || null;
    this.stagePhase = 'closing';
    this.phaseTime = 0;
    this.turnProgress = 0;
    this.resetCamera();
  }

  buildSpreadRuntime(spread) {
    this.currentSpread = spread;
    this.targetFloorB = spread.floorTint || [0.6, 0.56, 0.45];

    const items = [];
    // Layer 0：竖立天空幕布
    items.push({
      id: '__backdrop__',
      key: spread.backdropKey,
      currentKey: spread.backdropKey,
      x: 0,
      z: -0.228,
      width: 0.435,
      height: 0.305,
      layer: 0,
      isBackdrop: true,
      sway: 0,
      floatY: 0,
      interactive: false,
      fallbackColor: spread.floorColor || [0.42, 0.52, 0.62],
      hopTime: 0,
      shakeTime: 0,
      fleeProgress: 0,
      fleeing: false,
      transformScale: 1.0,
      transformFlash: 0
    });

    // Layer 1~4：远中景分层 + 主地标 + 双表情角色 + 前景花草
    const layers = spread.layers || [];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      const aspect = getAssetAspect(l.key, 0.92);
      const height = l.height || 0.14;
      const width = clamp(height * aspect, 0.06, 0.42);
      items.push({
        id: l.id,
        label: l.label || '',
        key: l.key,
        happyKey: l.happyKey || '',
        transformKey: l.transformKey || '',
        currentKey: l.key,
        x: l.x || 0,
        z: l.z || 0,
        width,
        height,
        layer: l.layer || 2,
        isBackdrop: false,
        isStarCore: Boolean(l.isStarCore),
        sway: l.sway || 0,
        floatY: l.floatY || 0,
        interactive: Boolean(l.interactive),
        glowPoint: l.glowPoint || null,
        fallbackColor: l.interactive ? [0.88, 0.62, 0.38] : [0.46, 0.64, 0.48],
        hopTime: 0,
        shakeTime: 0,
        fleeProgress: 0,
        fleeing: false,
        transformScale: 1.0,
        transformFlash: 0
      });
    }

    // 按 Z 从远到近排序渲染，保证半透明边缘混合无遮挡穿帮
    items.sort((a, b) => a.z - b.z);
    this.spreadItems = items;
  }

  setActiveBeacon(targetId) {
    this.activeBeaconId = targetId || null;
  }

  /** 执行剧情节点动画：切换开心表情、变身、弹跳、摇晃、逃跑、聚焦镜头、爆发粒子 */
  triggerStepEffects(step) {
    if (!step) return;

    const findById = (id) => this.spreadItems.find((it) => it.id === id);

    if (step.happyTargets) {
      step.happyTargets.forEach((id) => {
        const it = findById(id);
        if (!it) return;
        if (it.happyKey) {
          it.currentKey = it.happyKey;
          it.width = clamp(it.height * getAssetAspect(it.happyKey, it.width / it.height), 0.06, 0.42);
        }
        it.hopTime = 0.85;
      });
    }

    if (step.shakeTargets) {
      step.shakeTargets.forEach((id) => {
        const it = findById(id);
        if (it) it.shakeTime = 0.95;
      });
    }

    if (step.transformTargets) {
      step.transformTargets.forEach((id) => {
        const it = findById(id);
        if (it && it.transformKey) {
          it.currentKey = it.transformKey;
          it.height = Math.max(it.height, 0.205);
          it.width = clamp(it.height * getAssetAspect(it.transformKey, 0.72), 0.08, 0.36);
          it.transformFlash = 1.0;
          it.hopTime = 0.9;
        }
      });
    }

    if (step.fleeTargets) {
      step.fleeTargets.forEach((id) => {
        const it = findById(id);
        if (it) it.fleeing = true;
      });
    }

    // 爆发魔法粒子
    const targetItem = findById(step.targetId);
    const bx = 0.228 + (targetItem ? targetItem.x : 0);
    const by = targetItem ? targetItem.height * 0.65 : 0.14;
    const bz = targetItem ? targetItem.z : 0;
    this.spawnBurst(bx, by, bz, step.burstEffect || 'gold-stars');

    // 推近特写镜头
    if (step.focus) {
      this.focusOn(step.focus.x || 0, step.focus.y || 0.12, step.focus.zoom || 0.74);
    }
  }

  /** 彩蛋轻点反响 */
  triggerBonusReaction(targetId) {
    const it = this.spreadItems.find((item) => item.id === targetId);
    if (!it) return;
    it.hopTime = 0.7;
    it.shakeTime = 0.65;
    if (it.happyKey) {
      it.currentKey = it.happyKey;
    }
    this.spawnBurst(0.228 + it.x, it.height * 0.6, it.z, 'gold-stars');
  }

  focusOn(localX, localY, zoomRatio) {
    const ov = this.overviewCam;
    const wx = 0.228 + localX;
    this.targetCamLook = [lerp(ov.look[0], wx, 0.65), lerp(ov.look[1], localY, 0.7), 0.02];
    const zScale = clamp(zoomRatio || 0.75, 0.64, 0.92);
    this.targetCamPos = [
      lerp(ov.pos[0], wx, 0.55),
      ov.pos[1] * (0.82 + (zScale - 0.7) * 0.4),
      ov.pos[2] * zScale
    ];
  }

  resetCamera() {
    this.targetCamPos = this.overviewCam.pos.slice();
    this.targetCamLook = this.overviewCam.look.slice();
    this.targetParallaxX = 0;
    this.targetParallaxY = 0;
  }

  applyParallaxDrag(dx, dy) {
    this.targetParallaxX = clamp(this.targetParallaxX - dx * 0.0012, -0.14, 0.14);
    this.targetParallaxY = clamp(this.targetParallaxY + dy * 0.0009, -0.07, 0.09);
  }

  relaxParallax() {
    this.targetParallaxX *= 0.45;
    this.targetParallaxY *= 0.45;
  }

  /** 屏幕点选 3D 立体角色/地标拾取（带友好触控外扩） */
  pickTargetAt(screenX, screenY) {
    if (this.stagePhase !== 'idle' || this.spreadItems.length === 0) return null;

    let bestHit = null;
    let bestZ = -999;
    const pad = 16;

    for (let i = 0; i < this.spreadItems.length; i++) {
      const it = this.spreadItems[i];
      if (!it.interactive || it.fleeing) continue;

      const wx = 0.228 + it.x;
      const wz = it.z;
      const hw = it.width * 0.52;
      const pBL = projectToScreen(this.vpMatrix, wx - hw, 0, wz, this.width, this.height);
      const pBR = projectToScreen(this.vpMatrix, wx + hw, 0, wz, this.width, this.height);
      const pTL = projectToScreen(this.vpMatrix, wx - hw, it.height, wz, this.width, this.height);
      const pTR = projectToScreen(this.vpMatrix, wx + hw, it.height, wz, this.width, this.height);
      if (!pBL || !pBR || !pTL || !pTR) continue;

      const minX = Math.min(pBL.sx, pBR.sx, pTL.sx, pTR.sx) - pad;
      const maxX = Math.max(pBL.sx, pBR.sx, pTL.sx, pTR.sx) + pad;
      const minY = Math.min(pBL.sy, pBR.sy, pTL.sy, pTR.sy) - pad;
      const maxY = Math.max(pBL.sy, pBR.sy, pTL.sy, pTR.sy) + pad;

      if (screenX >= minX && screenX <= maxX && screenY >= minY && screenY <= maxY) {
        // 优先命中当前待探索目标，其次命中更靠前景的立牌
        const priorityZ = it.id === this.activeBeaconId ? wz + 0.5 : wz;
        if (priorityZ > bestZ) {
          bestZ = priorityZ;
          bestHit = { id: it.id, label: it.label };
        }
      }
    }

    return bestHit;
  }

  spawnBurst(wx, wy, wz, kind) {
    const isSnow = kind === 'snow-flurry';
    for (let i = 48; i < this.maxParticles; i++) {
      const p = this.particles[i];
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.05 + Math.random() * 0.14;
      p.active = true;
      p.life = 0;
      p.maxLife = 1.1 + Math.random() * 0.9;
      p.x = wx + (Math.random() - 0.5) * 0.04;
      p.y = wy + (Math.random() - 0.5) * 0.04;
      p.z = wz + (Math.random() - 0.5) * 0.03;
      p.vx = Math.cos(angle) * speed;
      p.vy = isSnow ? 0.04 + Math.random() * 0.08 : 0.06 + Math.random() * 0.13;
      p.vz = Math.sin(angle) * speed * 0.6;
      p.size = isSnow ? 4.5 + Math.random() * 5.0 : 5.5 + Math.random() * 6.5;
      p.color = isSnow
        ? [0.9, 0.96, 1.0]
        : (kind === 'fireflies' ? [0.95, 1.0, 0.62] : [1.0, 0.88, 0.48]);
    }
  }

  updateTurnPageGeometry(progress, direction) {
    // progress ∈ [0, 1]：从右向左翻（direction=1）或从左向右翻（direction=-1）
    const p = direction >= 0 ? progress : 1 - progress;
    const angle = p * Math.PI; // 0 = 贴在右页, π = 贴在左页
    const arch = Math.sin(p * Math.PI) * 0.135;
    const pageW = 0.452;
    const z0 = -0.264;
    const z1 = 0.264;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let i = 0; i < this.turnSegments; i++) {
      const u0 = i / this.turnSegments;
      const u1 = (i + 1) / this.turnSegments;
      const r0 = u0 * pageW;
      const r1 = u1 * pageW;
      const lift0 = Math.sin(u0 * Math.PI) * arch;
      const lift1 = Math.sin(u1 * Math.PI) * arch;

      // 沿书脊折叠旋转 + 法向柔性拱起
      const x0 = r0 * cosA;
      const y0 = 0.004 + r0 * sinA + lift0;
      const x1 = r1 * cosA;
      const y1 = 0.004 + r1 * sinA + lift1;

      const base = i * 18;
      this.turnPosArr[base] = x0; this.turnPosArr[base + 1] = y0; this.turnPosArr[base + 2] = z0;
      this.turnPosArr[base + 3] = x1; this.turnPosArr[base + 4] = y1; this.turnPosArr[base + 5] = z0;
      this.turnPosArr[base + 6] = x0; this.turnPosArr[base + 7] = y0; this.turnPosArr[base + 8] = z1;

      this.turnPosArr[base + 9] = x0; this.turnPosArr[base + 10] = y0; this.turnPosArr[base + 11] = z1;
      this.turnPosArr[base + 12] = x1; this.turnPosArr[base + 13] = y1; this.turnPosArr[base + 14] = z0;
      this.turnPosArr[base + 15] = x1; this.turnPosArr[base + 16] = y1; this.turnPosArr[base + 17] = z1;
    }

    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.turnPosBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.turnPosArr);
  }

  updateParticles(dt) {
    const kind = (this.currentSpread && this.currentSpread.ambientKind) || 'embers';
    const isSnow = kind === 'snow';

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      let alpha = 0;

      if (p.isAmbient) {
        if (isSnow) {
          p.y -= dt * (0.045 + (i % 5) * 0.01);
          p.x += Math.sin(this.elapsed * 1.4 + p.phase) * dt * 0.025;
          if (p.y < 0.01) {
            p.y = 0.36;
            p.x = 0.228 + (Math.random() - 0.5) * 0.46;
            p.z = (Math.random() - 0.5) * 0.36;
          }
          p.color[0] = 0.92; p.color[1] = 0.97; p.color[2] = 1.0;
          alpha = 0.72 * (0.55 + 0.45 * Math.sin(this.elapsed * 2.2 + p.phase));
        } else {
          p.y += dt * (0.014 + (i % 4) * 0.006);
          p.x += Math.sin(this.elapsed * 0.95 + p.phase) * dt * 0.018;
          p.z += Math.cos(this.elapsed * 0.85 + p.phase) * dt * 0.014;
          if (p.y > 0.34) {
            p.y = 0.02;
            p.x = 0.228 + (Math.random() - 0.5) * 0.44;
            p.z = (Math.random() - 0.5) * 0.34;
          }
          if (kind === 'fireflies') {
            p.color[0] = 0.96; p.color[1] = 0.98; p.color[2] = 0.6;
          } else if (kind === 'stardust') {
            p.color[0] = 0.86; p.color[1] = 0.92; p.color[2] = 1.0;
          } else {
            p.color[0] = 1.0; p.color[1] = 0.86; p.color[2] = 0.56;
          }
          alpha = 0.65 * (0.35 + 0.65 * Math.sin(this.elapsed * 2.6 + p.phase));
        }
        // 翻页过程中温和淡出粒子
        if (this.stagePhase === 'turning') alpha *= 0.25;
      } else if (p.active) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          alpha = 0;
        } else {
          const ratio = p.life / p.maxLife;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vy -= dt * 0.09;
          alpha = Math.sin(ratio * Math.PI) * 0.95;
        }
      }

      this.particlePosArr[i * 3] = p.x;
      this.particlePosArr[i * 3 + 1] = p.y;
      this.particlePosArr[i * 3 + 2] = p.z;
      this.particleColArr[i * 3] = p.color[0];
      this.particleColArr[i * 3 + 1] = p.color[1];
      this.particleColArr[i * 3 + 2] = p.color[2];
      this.particleMetaArr[i * 2] = p.size;
      this.particleMetaArr[i * 2 + 1] = alpha;
    }

    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particlePosBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particlePosArr);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleColBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleColArr);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleMetaBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleMetaArr);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastMs = Date.now();
    const tick = () => {
      if (!this.running) return;
      this.rafId = this.canvas.requestAnimationFrame(tick);
      const now = Date.now();
      const dt = Math.min(Math.max((now - this.lastMs) / 1000, 0.001), 0.05);
      this.lastMs = now;
      this.elapsed += dt;
      this.renderFrame(dt);
    };
    this.rafId = this.canvas.requestAnimationFrame(tick);
  }

  pause() {
    this.running = false;
    if (this.rafId !== null && typeof this.canvas.cancelAnimationFrame === 'function') {
      this.canvas.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resume() {
    this.start();
  }

  drawSurface(geo, colorA, colorB, mode, opacity) {
    const gl = this.gl;
    const p = this.surfProg;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.mv, false, this.viewMatrix);
    gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
    gl.uniform3f(p.u.colorA, colorA[0], colorA[1], colorA[2]);
    gl.uniform3f(p.u.colorB, colorB[0], colorB[1], colorB[2]);
    gl.uniform1f(p.u.mode, mode);
    gl.uniform1f(p.u.opacity, opacity);
    gl.uniform1f(p.u.lampGlow, this.lampGlow);
    this.bindAttribs([
      { loc: p.a.pos, buf: geo.posBuf, size: 3 },
      { loc: p.a.uv, buf: geo.uvBuf, size: 2 }
    ]);
    gl.drawArrays(gl.TRIANGLES, 0, geo.count);
  }

  renderFrame(dt) {
    const gl = this.gl;

    // 1. 严格三段式翻页推进
    let foldAllProgress = 1.0;
    if (this.stagePhase === 'closing') {
      this.phaseTime += dt;
      const t = clamp(this.phaseTime / 0.36, 0, 1);
      foldAllProgress = 1.0 - easeInOutCubic(t);
      if (t >= 1) {
        this.stagePhase = 'turning';
        this.phaseTime = 0;
        if (this.nextSpread) {
          this.buildSpreadRuntime(this.nextSpread);
          this.nextSpread = null;
        }
        if (this.onTurnMidpoint) {
          const cb = this.onTurnMidpoint;
          this.onTurnMidpoint = null;
          cb();
        }
      }
    } else if (this.stagePhase === 'turning') {
      this.phaseTime += dt;
      const t = clamp(this.phaseTime / 0.66, 0, 1);
      this.turnProgress = easeInOutCubic(t);
      foldAllProgress = 0.0;
      this.updateTurnPageGeometry(this.turnProgress, this.turnDirection);
      if (t >= 1) {
        this.stagePhase = 'opening';
        this.phaseTime = 0;
      }
    } else if (this.stagePhase === 'opening') {
      this.phaseTime += dt;
      if (this.phaseTime >= 0.85) {
        this.stagePhase = 'idle';
        if (this.onTurnComplete) {
          const cb = this.onTurnComplete;
          this.onTurnComplete = null;
          cb();
        }
      }
    }

    // 2. 平滑灯光、地面色与相机插值
    const smooth = 1 - Math.exp(-5.5 * dt);
    this.lampGlow = lerp(this.lampGlow, this.lampOn ? 1.0 : 0.28, smooth);
    for (let c = 0; c < 3; c++) {
      this.currentFloorB[c] = lerp(this.currentFloorB[c], this.targetFloorB[c], smooth);
      this.camPos[c] = lerp(this.camPos[c], this.targetCamPos[c], smooth);
      this.camLook[c] = lerp(this.camLook[c], this.targetCamLook[c], smooth);
    }
    this.parallaxX = lerp(this.parallaxX, this.targetParallaxX, smooth);
    this.parallaxY = lerp(this.parallaxY, this.targetParallaxY, smooth);

    mat4LookAt(
      this.viewMatrix,
      this.camPos[0] + this.parallaxX,
      this.camPos[1] + this.parallaxY,
      this.camPos[2],
      this.camLook[0],
      this.camLook[1],
      this.camLook[2]
    );
    mat4Multiply(this.vpMatrix, this.projMatrix, this.viewMatrix);

    // 3. 清屏（必须先恢复 depthMask(true)，否则上一帧留下的 depthMask(false) 会让 DEPTH_BUFFER_BIT 清除失效！）
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);

    const bgR = lerp(0.08, 0.16, this.lampGlow);
    const bgG = lerp(0.14, 0.24, this.lampGlow);
    const bgB = lerp(0.14, 0.2, this.lampGlow);
    gl.clearColor(bgR, bgG, bgB, 1.0);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 4. 书桌 + 精装书本体
    const coverCol = (this.story && this.story.coverColor) || [0.18, 0.36, 0.29];
    const ribbonCol = (this.story && this.story.ribbonColor) || [0.85, 0.45, 0.3];

    this.drawSurface(this.deskGeo, [0.34, 0.23, 0.15], [0.64, 0.48, 0.31], 0, 1.0);
    this.drawSurface(this.coverGeo, coverCol, [coverCol[0] * 0.72, coverCol[1] * 0.72, coverCol[2] * 0.72], 1, 1.0);
    this.drawSurface(this.blockGeo, [0.88, 0.83, 0.72], [0.82, 0.77, 0.66], 1, 1.0);
    this.drawSurface(this.leftPageGeo, [0.96, 0.93, 0.85], [0.91, 0.86, 0.74], 2, 1.0);
    this.drawSurface(this.rightPageGeo, this.currentFloorA, this.currentFloorB, 2, 1.0);
    this.drawSurface(this.ribbonGeo, ribbonCol, ribbonCol, 1, 1.0);

    // 5. 翻页中绘制柔性弧拱纸页
    if (this.stagePhase === 'turning') {
      this.drawSurface(
        { posBuf: this.turnPosBuf, uvBuf: this.turnUvBuf, count: this.turnVertCount },
        [0.97, 0.94, 0.86],
        [0.92, 0.88, 0.78],
        3,
        1.0
      );
    }

    // 6. 绘制引导光环（Beacon，提示当前可点击角色）
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);

    if (this.stagePhase === 'idle' && this.activeBeaconId) {
      const target = this.spreadItems.find((it) => it.id === this.activeBeaconId);
      if (target && !target.fleeing) {
        mat4FromTRS(this.modelMatrix, 0.228 + target.x, 0.004, target.z, 0, 0, 0, 1, 1, 1);
        mat4Multiply(this.mvMatrix, this.viewMatrix, this.modelMatrix);
        const bp = this.beaconProg;
        gl.useProgram(bp.program);
        gl.uniformMatrix4fv(bp.u.mv, false, this.mvMatrix);
        gl.uniformMatrix4fv(bp.u.proj, false, this.projMatrix);
        gl.uniform1f(bp.u.radius, 0.056);
        gl.uniform1f(bp.u.time, this.elapsed);
        gl.uniform1f(bp.u.opacity, 0.88);
        this.bindAttribs([{ loc: bp.a.corner, buf: this.beaconQuadBuf, size: 2 }]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    }

    // 7. 绘制所有 2.5D 立体纸雕立牌与天空幕布（按远→近透明混合）
    if (this.stagePhase !== 'turning' && this.spreadItems.length > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const cp = this.cardProg;
      gl.useProgram(cp.program);
      gl.uniformMatrix4fv(cp.u.proj, false, this.projMatrix);
      this.bindAttribs([{ loc: cp.a.quad, buf: this.cardQuadBuf, size: 2 }]);

      for (let i = 0; i < this.spreadItems.length; i++) {
        const it = this.spreadItems[i];
        if (it.fleeProgress >= 1.0) continue;

        // 严格三段式各层错峰弹性立起进度
        let pop = foldAllProgress;
        if (this.stagePhase === 'opening') {
          const delay = it.layer * 0.09;
          const raw = clamp((this.phaseTime - delay) / 0.44, 0, 1);
          pop = raw <= 0 ? 0 : easeOutBack(raw);
        }
        if (pop <= 0.01) continue;

        // 更新角色动画（跳跃 / 摇晃 / 变身闪光 / 鼠王逃跑）
        let hopY = 0;
        if (it.hopTime > 0) {
          it.hopTime = Math.max(0, it.hopTime - dt * 1.45);
          hopY = Math.sin(it.hopTime * Math.PI * 2.0) * 0.032 * it.hopTime;
        }
        let rotZ = it.sway ? Math.sin(this.elapsed * 1.6 + i) * it.sway : 0;
        if (it.shakeTime > 0) {
          it.shakeTime = Math.max(0, it.shakeTime - dt * 1.35);
          rotZ += Math.sin(this.elapsed * 22.0) * 0.08 * it.shakeTime;
        }
        if (it.transformFlash > 0) {
          it.transformFlash = Math.max(0, it.transformFlash - dt * 1.2);
        }
        let fleeX = 0;
        if (it.fleeing) {
          it.fleeProgress = Math.min(1, it.fleeProgress + dt * 1.35);
          fleeX = easeOutCubic(it.fleeProgress) * 0.34;
          hopY += Math.abs(Math.sin(it.fleeProgress * Math.PI * 4)) * 0.025;
        }

        const floatOffset = it.floatY ? Math.sin(this.elapsed * 2.1 + i) * it.floatY : 0;
        // 绕底边向书页折叠的角度（pop=0 时平躺 -π/2，pop=1 时笔直立起 0）
        const rotX = -Math.PI * 0.5 * (1.0 - clamp(pop, 0, 1.12));
        const scale = (1.0 - it.fleeProgress * 0.7) * (1.0 + Math.sin(it.transformFlash * Math.PI) * 0.16);
        const opacity = clamp(pop * 1.25, 0, 1) * (1.0 - it.fleeProgress);

        mat4FromTRS(
          this.modelMatrix,
          0.228 + it.x + fleeX,
          0.002 + hopY + floatOffset,
          it.z,
          rotX,
          0,
          rotZ,
          scale,
          scale,
          1.0
        );
        mat4Multiply(this.mvMatrix, this.viewMatrix, this.modelMatrix);

        const tex = this.textures.get(it.currentKey) || this.textures.get(it.key) || null;
        if (tex) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
        }

        const isBeaconTarget = it.id === this.activeBeaconId && this.stagePhase === 'idle';
        const highlight = (isBeaconTarget ? 0.12 + 0.1 * Math.sin(this.elapsed * 4.2) : 0.0) + it.transformFlash * 0.85;

        gl.uniformMatrix4fv(cp.u.mv, false, this.mvMatrix);
        gl.uniform2f(cp.u.size, it.width, it.height);
        gl.uniform1i(cp.u.tex, 0);
        gl.uniform1f(cp.u.hasTex, tex ? 1.0 : 0.0);
        gl.uniform3f(cp.u.fallbackColor, it.fallbackColor[0], it.fallbackColor[1], it.fallbackColor[2]);
        gl.uniform1f(cp.u.opacity, opacity);
        gl.uniform1f(cp.u.highlight, highlight);
        gl.uniform1f(cp.u.brightness, 0.84 + 0.2 * this.lampGlow);
        gl.uniform1f(cp.u.isBackdrop, it.isBackdrop ? 1.0 : 0.0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    // 8. GPU 环境魔法粒子 + 点击爆发星尘
    this.updateParticles(dt);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    {
      const pp = this.particleProg;
      gl.useProgram(pp.program);
      gl.uniformMatrix4fv(pp.u.mv, false, this.viewMatrix);
      gl.uniformMatrix4fv(pp.u.proj, false, this.projMatrix);
      gl.uniform1f(pp.u.pixelRatio, this.pixelRatio);
      this.bindAttribs([
        { loc: pp.a.pos, buf: this.particlePosBuf, size: 3 },
        { loc: pp.a.color, buf: this.particleColBuf, size: 3 },
        { loc: pp.a.meta, buf: this.particleMetaBuf, size: 2 }
      ]);
      gl.drawArrays(gl.POINTS, 0, this.maxParticles);
    }
  }

  dispose() {
    this.pause();
    const gl = this.gl;
    if (!gl) return;
    this.textures.forEach((tex) => {
      if (tex) gl.deleteTexture(tex);
    });
    this.textures.clear();
    for (let i = 0; i < this.buffers.length; i++) gl.deleteBuffer(this.buffers[i]);
    for (let i = 0; i < this.programs.length; i++) gl.deleteProgram(this.programs[i]);
    this.buffers = [];
    this.programs = [];
  }
}

module.exports = { PopupBookEngine };
