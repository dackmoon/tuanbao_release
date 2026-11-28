/**
 * 星愿圣诞树 · 微信小程序原生 WebGL 1.0 渲染引擎
 * - 零第三方 3D 框架依赖，专为移动端 60fps 与竖屏构图优化
 * - 支持四态 GPU 涡流形变、3 套主题实时切换、单指旋转 / 双指缩放、可选手势联动
 */

const {
  createMat4,
  mat4Identity,
  mat4Perspective,
  mat4LookAt,
  mat4Multiply,
  mat4FromTRS,
  clamp,
  lerp
} = require('./math3d');
const { THEMES } = require('./themes');
const SHADERS = require('./shaders');
const {
  TREE_TOP_Y,
  PLAQUE_CENTER_Y,
  PLAQUE_RING_TOP_Y,
  createFoliageData,
  fillFoliageColors,
  createRibbonData,
  fillRibbonColors,
  createBaseRingData,
  fillBaseRingColors,
  createOrnamentsData,
  fillOrnamentColors,
  createStar3DMesh,
  createAtmosphereData
} = require('./geometry');

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader 编译失败: ${info}`);
  }
  return shader;
}

function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program 链接失败: ${info}`);
  }
  return program;
}

function createBuffer(gl, data, usage) {
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
  return buf;
}

class ChristmasEngine {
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

    const gl = this.gl;
    this.theme = options.theme || THEMES[0];
    this.width = options.width || 375;
    this.height = options.height || 667;
    this.pixelRatio = clamp(options.pixelRatio || 1.5, 1, 1.75);
    this.quality = options.quality || 'balanced';
    this.textCanvas = options.textCanvas || null;

    this.maxEnabledAttribs = 0;
    this.buffersToDispose = [];
    this.programsToDispose = [];
    this.textTexture = null;

    // 相机与轨道交互参数（竖屏自动拉远确保树与星环完整入画）
    this.fov = 46;
    this.aspect = this.width / Math.max(1, this.height);
    this.defaultDistance = this.computeResponsiveDistance(this.aspect);
    this.baseCameraDistance = this.defaultDistance;
    this.currentDistance = this.defaultDistance;
    this.minDistance = 11.5;
    this.maxDistance = 48.0;

    this.camAzimuth = 0;
    this.targetAzimuth = 0;
    this.camPolar = Math.PI * 0.47;
    this.targetPolar = Math.PI * 0.47;
    this.targetCenterY = 0.85;
    this.currentCenterY = 0.85;
    this.isUserDragging = false;

    // 四态权重: [tree, galaxy, plaque, heart]
    this.currentMode = 'tree';
    this.currentWeights = [1, 0, 0, 0];
    this.targetWeights = [1, 0, 0, 0];

    // 自转与手势偏移
    this.autoRotateAngle = 0;
    this.handSpinOffset = 0;
    this.handTiltOffset = 0;
    this.targetHandSpin = 0;
    this.targetHandTilt = 0;
    this.targetZoomOffset = 0;
    this.currentZoomOffset = 0;

    // 复用的矩阵（零每帧 GC）
    this.projMatrix = createMat4();
    this.viewMatrix = createMat4();
    this.rootMatrix = createMat4();
    this.mvMatrix = createMat4();
    this.tmpMatrix = createMat4();
    this.subMatrix = createMat4();

    // 时钟与循环
    this.running = false;
    this.rafId = null;
    this.lastTimeMs = 0;
    this.elapsedTime = 0;

    this.resize(this.width, this.height, this.pixelRatio);
    this.initPrograms();
    this.initSceneData();

    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  }

  computeResponsiveDistance(aspect) {
    // 桌面 16:9 约 21.5；手机竖屏 (~0.48~0.6) 自动补偿拉远至 30~34，完整容纳圣诞树与 Merry Christmas 星环
    if (aspect >= 1.0) return 22.0;
    return clamp(21.5 / Math.pow(Math.max(aspect, 0.42), 0.56), 24.0, 35.5);
  }

  resize(width, height, pixelRatio) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = clamp(pixelRatio || this.pixelRatio, 1, 1.75);

    this.canvas.width = Math.floor(this.width * this.pixelRatio);
    this.canvas.height = Math.floor(this.height * this.pixelRatio);

    this.aspect = this.width / this.height;
    this.defaultDistance = this.computeResponsiveDistance(this.aspect);
    if (!this.isUserDragging) {
      this.baseCameraDistance = this.defaultDistance;
    }

    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    mat4Perspective(this.projMatrix, this.fov, this.aspect, 0.1, 220);
  }

  initPrograms() {
    const gl = this.gl;

    // 1. 四态粒子程序
    const morphProg = createProgram(gl, SHADERS.MORPH_PARTICLE_VERTEX, SHADERS.MORPH_PARTICLE_FRAGMENT);
    this.programsToDispose.push(morphProg);
    this.morphProg = {
      program: morphProg,
      a: {
        treePosH: gl.getAttribLocation(morphProg, 'aTreePosH'),
        galaxyPos: gl.getAttribLocation(morphProg, 'aGalaxyPos'),
        plaquePos: gl.getAttribLocation(morphProg, 'aPlaquePos'),
        heartPos: gl.getAttribLocation(morphProg, 'aHeartPos'),
        treeColor: gl.getAttribLocation(morphProg, 'aTreeColor'),
        galaxyColor: gl.getAttribLocation(morphProg, 'aGalaxyColor'),
        plaqueColor: gl.getAttribLocation(morphProg, 'aPlaqueColor'),
        heartColor: gl.getAttribLocation(morphProg, 'aHeartColor'),
        params: gl.getAttribLocation(morphProg, 'aParams')
      },
      u: {
        mv: gl.getUniformLocation(morphProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(morphProg, 'uProjectionMatrix'),
        time: gl.getUniformLocation(morphProg, 'uTime'),
        weights: gl.getUniformLocation(morphProg, 'uWeights'),
        transition: gl.getUniformLocation(morphProg, 'uTransition'),
        pixelRatio: gl.getUniformLocation(morphProg, 'uPixelRatio'),
        pointScale: gl.getUniformLocation(morphProg, 'uPointScale'),
        swirlStrength: gl.getUniformLocation(morphProg, 'uSwirlStrength'),
        pulseFlow: gl.getUniformLocation(morphProg, 'uPulseFlow'),
        modeAlpha: gl.getUniformLocation(morphProg, 'uModeAlpha')
      }
    };

    // 2. 3D 金属彩球 & 水晶棱镜程序
    const ornamentProg = createProgram(gl, SHADERS.ORNAMENT_VERTEX, SHADERS.ORNAMENT_FRAGMENT);
    this.programsToDispose.push(ornamentProg);
    this.ornamentProg = {
      program: ornamentProg,
      a: {
        treePos: gl.getAttribLocation(ornamentProg, 'aTreePos'),
        galaxyPos: gl.getAttribLocation(ornamentProg, 'aGalaxyPos'),
        plaquePos: gl.getAttribLocation(ornamentProg, 'aPlaquePos'),
        heartPos: gl.getAttribLocation(ornamentProg, 'aHeartPos'),
        color: gl.getAttribLocation(ornamentProg, 'aColor'),
        meta: gl.getAttribLocation(ornamentProg, 'aMeta')
      },
      u: {
        mv: gl.getUniformLocation(ornamentProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(ornamentProg, 'uProjectionMatrix'),
        time: gl.getUniformLocation(ornamentProg, 'uTime'),
        weights: gl.getUniformLocation(ornamentProg, 'uWeights'),
        transition: gl.getUniformLocation(ornamentProg, 'uTransition'),
        pixelRatio: gl.getUniformLocation(ornamentProg, 'uPixelRatio')
      }
    };

    // 3. 立体五角星程序
    const starProg = createProgram(gl, SHADERS.STAR_MESH_VERTEX, SHADERS.STAR_MESH_FRAGMENT);
    this.programsToDispose.push(starProg);
    this.starProg = {
      program: starProg,
      a: {
        pos: gl.getAttribLocation(starProg, 'aPosition'),
        normal: gl.getAttribLocation(starProg, 'aNormal')
      },
      u: {
        mv: gl.getUniformLocation(starProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(starProg, 'uProjectionMatrix'),
        color: gl.getUniformLocation(starProg, 'uColor'),
        pulse: gl.getUniformLocation(starProg, 'uPulse')
      }
    };

    // 4. 树顶星十字星芒光晕程序
    const haloProg = createProgram(gl, SHADERS.HALO_VERTEX, SHADERS.HALO_FRAGMENT);
    this.programsToDispose.push(haloProg);
    this.haloProg = {
      program: haloProg,
      a: { corner: gl.getAttribLocation(haloProg, 'aCorner') },
      u: {
        mv: gl.getUniformLocation(haloProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(haloProg, 'uProjectionMatrix'),
        scale: gl.getUniformLocation(haloProg, 'uScale'),
        color: gl.getUniformLocation(haloProg, 'uColor'),
        opacity: gl.getUniformLocation(haloProg, 'uOpacity'),
        time: gl.getUniformLocation(haloProg, 'uTime')
      }
    };

    // 5. 星愿挂片程序
    const cardProg = createProgram(gl, SHADERS.CARD_VERTEX, SHADERS.CARD_FRAGMENT);
    this.programsToDispose.push(cardProg);
    this.cardProg = {
      program: cardProg,
      a: { corner: gl.getAttribLocation(cardProg, 'aCorner') },
      u: {
        mv: gl.getUniformLocation(cardProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(cardProg, 'uProjectionMatrix'),
        color: gl.getUniformLocation(cardProg, 'uColor'),
        opacity: gl.getUniformLocation(cardProg, 'uOpacity')
      }
    };

    // 5b. Merry Christmas 柔光文字底晕平面程序
    const textPlaneProg = createProgram(gl, SHADERS.TEXT_PLANE_VERTEX, SHADERS.TEXT_PLANE_FRAGMENT);
    this.programsToDispose.push(textPlaneProg);
    this.textPlaneProg = {
      program: textPlaneProg,
      a: { corner: gl.getAttribLocation(textPlaneProg, 'aCorner') },
      u: {
        mv: gl.getUniformLocation(textPlaneProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(textPlaneProg, 'uProjectionMatrix'),
        halfSize: gl.getUniformLocation(textPlaneProg, 'uHalfSize'),
        texture: gl.getUniformLocation(textPlaneProg, 'uTexture'),
        opacity: gl.getUniformLocation(textPlaneProg, 'uOpacity')
      }
    };

    // 6. 飘雪程序
    const snowProg = createProgram(gl, SHADERS.SNOW_VERTEX, SHADERS.SNOW_FRAGMENT);
    this.programsToDispose.push(snowProg);
    this.snowProg = {
      program: snowProg,
      a: {
        pos: gl.getAttribLocation(snowProg, 'aPosition'),
        meta: gl.getAttribLocation(snowProg, 'aMeta')
      },
      u: {
        mv: gl.getUniformLocation(snowProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(snowProg, 'uProjectionMatrix'),
        time: gl.getUniformLocation(snowProg, 'uTime'),
        pixelRatio: gl.getUniformLocation(snowProg, 'uPixelRatio'),
        morph: gl.getUniformLocation(snowProg, 'uMorph')
      }
    };

    // 7. 远景星海 & 环绕金尘程序
    const simpleStarProg = createProgram(gl, SHADERS.SIMPLE_STAR_VERTEX, SHADERS.SIMPLE_STAR_FRAGMENT);
    this.programsToDispose.push(simpleStarProg);
    this.simpleStarProg = {
      program: simpleStarProg,
      a: {
        pos: gl.getAttribLocation(simpleStarProg, 'aPosition'),
        color: gl.getAttribLocation(simpleStarProg, 'aColor'),
        seed: gl.getAttribLocation(simpleStarProg, 'aSeed')
      },
      u: {
        mv: gl.getUniformLocation(simpleStarProg, 'uModelViewMatrix'),
        proj: gl.getUniformLocation(simpleStarProg, 'uProjectionMatrix'),
        pixelRatio: gl.getUniformLocation(simpleStarProg, 'uPixelRatio'),
        pointSize: gl.getUniformLocation(simpleStarProg, 'uPointSize'),
        time: gl.getUniformLocation(simpleStarProg, 'uTime'),
        opacity: gl.getUniformLocation(simpleStarProg, 'uOpacity')
      }
    };
  }

  trackBuf(data, usage) {
    const buf = createBuffer(this.gl, data, usage);
    this.buffersToDispose.push(buf);
    return buf;
  }

  uploadMorphLayer(data) {
    const gl = this.gl;
    return {
      data,
      count: data.count,
      bufs: {
        treePosH: this.trackBuf(data.treePosH),
        galaxyPos: this.trackBuf(data.galaxyPos),
        plaquePos: this.trackBuf(data.plaquePos),
        heartPos: this.trackBuf(data.heartPos),
        treeColor: this.trackBuf(data.treeColor, gl.DYNAMIC_DRAW),
        galaxyColor: this.trackBuf(data.galaxyColor, gl.DYNAMIC_DRAW),
        plaqueColor: this.trackBuf(data.plaqueColor),
        heartColor: this.trackBuf(data.heartColor),
        params: this.trackBuf(data.params)
      }
    };
  }

  initSceneData() {
    const gl = this.gl;
    const isLite = this.quality === 'lite';

    // 移动端性能分级粒子数（兼顾 60fps 流畅与星海层次密度）
    const foliageCount = isLite ? 8500 : 12800;
    const ribbonCount = isLite ? 2400 : 3600;
    const baseRingCount = isLite ? 1200 : 1800;
    const baubleCount = isLite ? 90 : 120;
    const crystalCount = isLite ? 55 : 75;
    const snowCount = isLite ? 1000 : 1500;
    const bgStarCount = isLite ? 1200 : 1600;

    const foliageData = createFoliageData(foliageCount, this.theme, this.textCanvas);
    this.foliage = this.uploadMorphLayer(foliageData);
    this.textWorldHalfW = (foliageData.textWorldW || 9.0) * 0.5;
    this.textWorldHalfH = (foliageData.textWorldH || 4.5) * 0.5;
    if (foliageData.textTexture) {
      const texInfo = foliageData.textTexture;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        texInfo.width,
        texInfo.height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        texInfo.data
      );
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.textTexture = tex;
    }

    this.ribbon = this.uploadMorphLayer(createRibbonData(ribbonCount, this.theme));
    this.baseRing = this.uploadMorphLayer(createBaseRingData(baseRingCount, this.theme));

    const ornData = createOrnamentsData(baubleCount, crystalCount, this.theme);
    this.ornaments = {
      data: ornData,
      count: ornData.count,
      bufs: {
        treePos: this.trackBuf(ornData.treePos),
        galaxyPos: this.trackBuf(ornData.galaxyPos),
        plaquePos: this.trackBuf(ornData.plaquePos),
        heartPos: this.trackBuf(ornData.heartPos),
        color: this.trackBuf(ornData.colors, gl.DYNAMIC_DRAW),
        meta: this.trackBuf(ornData.meta)
      }
    };

    const starMesh = createStar3DMesh();
    this.starMesh = {
      vertexCount: starMesh.vertexCount,
      posBuf: this.trackBuf(starMesh.positions),
      normalBuf: this.trackBuf(starMesh.normals)
    };

    // 通用单位矩形 Quad（供星芒光晕与星愿挂片复用）
    const quadCorners = new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]);
    this.quadBuf = this.trackBuf(quadCorners);

    const atmos = createAtmosphereData(snowCount, bgStarCount, 140);
    this.snow = {
      count: atmos.snow.count,
      posBuf: this.trackBuf(atmos.snow.pos),
      metaBuf: this.trackBuf(atmos.snow.meta)
    };
    this.bgStars = {
      count: atmos.bgStars.count,
      posBuf: this.trackBuf(atmos.bgStars.pos),
      colBuf: this.trackBuf(atmos.bgStars.col),
      seedBuf: this.trackBuf(atmos.bgStars.seed)
    };
    this.crownDust = {
      count: atmos.crownDust.count,
      posBuf: this.trackBuf(atmos.crownDust.pos),
      colBuf: this.trackBuf(atmos.crownDust.col, gl.DYNAMIC_DRAW),
      seedBuf: this.trackBuf(atmos.crownDust.seed),
      colArr: atmos.crownDust.col
    };
    this.plaqueCards = atmos.plaqueCards;
    this.updateCrownDustColor(this.theme.starColor);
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
      if (!used.has(loc)) {
        gl.disableVertexAttribArray(loc);
      }
    }
  }

  updateCrownDustColor(rgb) {
    const arr = this.crownDust.colArr;
    for (let i = 0; i < this.crownDust.count; i++) {
      arr[i * 3] = rgb[0];
      arr[i * 3 + 1] = rgb[1];
      arr[i * 3 + 2] = rgb[2];
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.crownDust.colBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr);
  }

  applyTheme(theme) {
    this.theme = theme;
    const gl = this.gl;

    fillFoliageColors(this.foliage.data, theme);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.foliage.bufs.treeColor);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.foliage.data.treeColor);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.foliage.bufs.galaxyColor);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.foliage.data.galaxyColor);

    fillRibbonColors(this.ribbon.data, theme);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbon.bufs.treeColor);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribbon.data.treeColor);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbon.bufs.galaxyColor);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribbon.data.galaxyColor);

    fillBaseRingColors(this.baseRing.data, theme);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.baseRing.bufs.treeColor);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.baseRing.data.treeColor);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.baseRing.bufs.galaxyColor);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.baseRing.data.galaxyColor);

    fillOrnamentColors(this.ornaments.data, theme);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ornaments.bufs.color);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ornaments.data.colors);

    this.updateCrownDustColor(theme.starColor);
  }

  setMode(mode) {
    this.currentMode = mode;
    if (mode === 'tree') this.targetWeights = [1, 0, 0, 0];
    else if (mode === 'galaxy') this.targetWeights = [0, 1, 0, 0];
    else if (mode === 'plaque') this.targetWeights = [0, 0, 1, 0];
    else if (mode === 'heart') this.targetWeights = [0, 0, 0, 1];
  }

  getMode() {
    return this.currentMode;
  }

  /** 触控交互：单指拖拽旋转 */
  rotateBy(deltaX, deltaY) {
    this.isUserDragging = true;
    const speed = 0.0068;
    this.targetAzimuth -= deltaX * speed;
    this.targetPolar = clamp(this.targetPolar - deltaY * speed, Math.PI * 0.18, Math.PI * 0.72);
  }

  /** 触控交互：双指捏合缩放 */
  zoomByScale(scaleRatio) {
    if (!scaleRatio || scaleRatio <= 0) return;
    this.isUserDragging = true;
    this.baseCameraDistance = clamp(
      this.baseCameraDistance / scaleRatio,
      this.minDistance,
      this.maxDistance
    );
  }

  endInteraction() {
    this.isUserDragging = false;
  }

  /** 双击画布复位视角 */
  resetCamera() {
    this.targetAzimuth = 0;
    this.targetPolar = Math.PI * 0.47;
    this.baseCameraDistance = this.defaultDistance;
  }

  /** 接入摄像头手势追踪状态 */
  applyGesture(gesture) {
    if (!gesture || !gesture.detected) {
      this.targetHandTilt = 0;
      this.targetZoomOffset = 0;
      return;
    }

    if (gesture.gesture === 'one') {
      this.currentMode = 'plaque';
      this.targetWeights = [0, 0, 1, 0];
    } else if (gesture.gesture === 'two') {
      this.currentMode = 'heart';
      this.targetWeights = [0, 0, 0, 1];
    } else {
      let mapped = gesture.openness;
      if (mapped < 0.22) mapped = 0;
      else if (mapped > 0.78) mapped = 1;
      else mapped = (mapped - 0.22) / (0.78 - 0.22);
      this.currentMode = mapped > 0.5 ? 'galaxy' : 'tree';
      this.targetWeights = [1 - mapped, mapped, 0, 0];
    }

    const spinRange = this.currentMode === 'plaque' ? 0.52 : 2.35;
    this.targetHandSpin = gesture.handX * spinRange;
    this.targetHandTilt = gesture.handY * (this.currentMode === 'plaque' ? 0.18 : 0.36);
    this.targetZoomOffset = (gesture.handProximity - 0.45) * -6.0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimeMs = Date.now();
    const tick = () => {
      if (!this.running) return;
      this.rafId = this.canvas.requestAnimationFrame(tick);
      const now = Date.now();
      const dt = Math.min(Math.max((now - this.lastTimeMs) / 1000, 0.001), 0.05);
      this.lastTimeMs = now;
      this.elapsedTime += dt;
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

  drawMorphLayer(layer, modelView, weights, transition) {
    const gl = this.gl;
    const p = this.morphProg;
    const d = layer.data;

    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.mv, false, modelView);
    gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
    gl.uniform1f(p.u.time, this.elapsedTime);
    gl.uniform4f(p.u.weights, weights[0], weights[1], weights[2], weights[3]);
    gl.uniform1f(p.u.transition, transition);
    gl.uniform1f(p.u.pixelRatio, this.pixelRatio);
    gl.uniform1f(p.u.pointScale, d.pointScale);
    gl.uniform1f(p.u.swirlStrength, d.swirlStrength);
    gl.uniform1f(p.u.pulseFlow, d.pulseFlow);
    gl.uniform4f(p.u.modeAlpha, d.modeAlpha[0], d.modeAlpha[1], d.modeAlpha[2], d.modeAlpha[3]);

    this.bindAttribs([
      { loc: p.a.treePosH, buf: layer.bufs.treePosH, size: 4 },
      { loc: p.a.galaxyPos, buf: layer.bufs.galaxyPos, size: 3 },
      { loc: p.a.plaquePos, buf: layer.bufs.plaquePos, size: 3 },
      { loc: p.a.heartPos, buf: layer.bufs.heartPos, size: 3 },
      { loc: p.a.treeColor, buf: layer.bufs.treeColor, size: 3 },
      { loc: p.a.galaxyColor, buf: layer.bufs.galaxyColor, size: 3 },
      { loc: p.a.plaqueColor, buf: layer.bufs.plaqueColor, size: 3 },
      { loc: p.a.heartColor, buf: layer.bufs.heartColor, size: 3 },
      { loc: p.a.params, buf: layer.bufs.params, size: 4 }
    ]);

    gl.drawArrays(gl.POINTS, 0, layer.count);
  }

  renderFrame(dt) {
    const gl = this.gl;
    const t = this.elapsedTime;
    const cw = this.currentWeights;
    const tw = this.targetWeights;

    // 1. 四态权重平滑插值并归一化
    const lerpFactor = 1 - Math.exp(-3.1 * dt);
    cw[0] = lerp(cw[0], tw[0], lerpFactor);
    cw[1] = lerp(cw[1], tw[1], lerpFactor);
    cw[2] = lerp(cw[2], tw[2], lerpFactor);
    cw[3] = lerp(cw[3], tw[3], lerpFactor);
    const sum = cw[0] + cw[1] + cw[2] + cw[3];
    if (sum > 0.0001) {
      cw[0] /= sum; cw[1] /= sum; cw[2] /= sum; cw[3] /= sum;
    }

    const maxWeight = Math.max(cw[0], cw[1], cw[2], cw[3]);
    const transition = Math.sin(Math.min(1, (1 - maxWeight) * 2.0) * Math.PI);
    const plaqueW = cw[2];

    // 2. 自转 + 手势偏转（祝福态自动正面清晰朝向观众）
    const spinSpeed = 0.24 * cw[0] + 0.09 * cw[1] + 0.22 * cw[3];
    this.autoRotateAngle += dt * spinSpeed;

    this.handSpinOffset = lerp(this.handSpinOffset, this.targetHandSpin, 1 - Math.exp(-5.0 * dt));
    this.handTiltOffset = lerp(this.handTiltOffset, this.targetHandTilt, 1 - Math.exp(-4.5 * dt));
    this.currentZoomOffset = lerp(this.currentZoomOffset, this.targetZoomOffset, 1 - Math.exp(-3.5 * dt));

    if (plaqueW > 0.02) {
      const wrapped = Math.atan2(Math.sin(this.autoRotateAngle), Math.cos(this.autoRotateAngle));
      this.autoRotateAngle = lerp(wrapped, 0, 1 - Math.exp(-4.8 * plaqueW * dt));
    }

    const plaqueGentleYaw = Math.sin(t * 0.65) * 0.13 * plaqueW;
    const rootRotY = this.autoRotateAngle + this.handSpinOffset + plaqueGentleYaw;
    const rootRotX = this.handTiltOffset;

    // 3. 阻尼轨道相机更新
    if (!this.isUserDragging && plaqueW > 0.35) {
      const wrappedAz = Math.atan2(Math.sin(this.targetAzimuth), Math.cos(this.targetAzimuth));
      this.targetAzimuth = lerp(wrappedAz, 0, 1 - Math.exp(-2.8 * plaqueW * dt));
    }

    const camSmooth = 1 - Math.exp(-7.5 * dt);
    this.camAzimuth = lerp(this.camAzimuth, this.targetAzimuth, camSmooth);
    this.camPolar = lerp(this.camPolar, this.targetPolar, camSmooth);

    const desiredCenterY = 0.85 * cw[0] + 0.0 * cw[1] + PLAQUE_CENTER_Y * plaqueW + 0.8 * cw[3];
    this.currentCenterY = lerp(this.currentCenterY, desiredCenterY, 1 - Math.exp(-3.2 * dt));

    // 祝福环在竖屏下较宽，自动拉远确保 Merry Christmas 与外围椭圆星环完整入画
    const portraitPlaqueExtra = this.aspect < 1 ? 5.5 : -1.2;
    const modeDistOffset = 0.0 * cw[0] + 2.4 * cw[1] + portraitPlaqueExtra * plaqueW - 0.8 * cw[3];
    const desiredDist = clamp(
      this.baseCameraDistance + modeDistOffset + this.currentZoomOffset,
      this.minDistance,
      this.maxDistance
    );
    this.currentDistance = lerp(this.currentDistance, desiredDist, 1 - Math.exp(-4.0 * dt));

    const sinPolar = Math.sin(this.camPolar);
    const eyeX = this.currentDistance * sinPolar * Math.sin(this.camAzimuth);
    const eyeY = this.currentCenterY + this.currentDistance * Math.cos(this.camPolar);
    const eyeZ = this.currentDistance * sinPolar * Math.cos(this.camAzimuth);

    mat4LookAt(this.viewMatrix, eyeX, eyeY, eyeZ, 0, this.currentCenterY, 0);
    mat4FromTRS(this.rootMatrix, 0, 0, 0, rootRotX, rootRotY, 0, 1, 1, 1);
    mat4Multiply(this.mvMatrix, this.viewMatrix, this.rootMatrix);

    // 4. 清屏
    const bg = this.theme.bgColor;
    gl.clearColor(bg[0], bg[1], bg[2], 1.0);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 5. 深空远景星海（加法混合，无深度写）
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    mat4FromTRS(this.subMatrix, 0, 0, 0, Math.sin(t * 0.01) * 0.05, t * 0.015, 0, 1, 1, 1);
    mat4Multiply(this.tmpMatrix, this.viewMatrix, this.subMatrix);
    {
      const p = this.simpleStarProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.mv, false, this.tmpMatrix);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      gl.uniform1f(p.u.pixelRatio, this.pixelRatio);
      gl.uniform1f(p.u.pointSize, 2.2);
      gl.uniform1f(p.u.time, t);
      gl.uniform1f(p.u.opacity, lerp(0.58, 0.92, cw[1]));
      this.bindAttribs([
        { loc: p.a.pos, buf: this.bgStars.posBuf, size: 3 },
        { loc: p.a.color, buf: this.bgStars.colBuf, size: 3 },
        { loc: p.a.seed, buf: this.bgStars.seedBuf, size: 1 }
      ]);
      gl.drawArrays(gl.POINTS, 0, this.bgStars.count);
    }

    // 6. 全局冬夜飘雪
    {
      const p = this.snowProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.mv, false, this.viewMatrix);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      gl.uniform1f(p.u.time, t);
      gl.uniform1f(p.u.pixelRatio, this.pixelRatio);
      gl.uniform1f(p.u.morph, cw[1]);
      this.bindAttribs([
        { loc: p.a.pos, buf: this.snow.posBuf, size: 3 },
        { loc: p.a.meta, buf: this.snow.metaBuf, size: 3 }
      ]);
      gl.drawArrays(gl.POINTS, 0, this.snow.count);
    }

    // 7. 主粒子层 + 双螺旋丝带层 + 底部星尘法阵
    this.drawMorphLayer(this.foliage, this.mvMatrix, cw, transition);
    this.drawMorphLayer(this.ribbon, this.mvMatrix, cw, transition);

    // 底部法阵在非祝福态缓慢逆转
    mat4FromTRS(this.subMatrix, 0, 0, 0, 0, -t * 0.14 * (1 - plaqueW), 0, 1, 1, 1);
    mat4Multiply(this.tmpMatrix, this.mvMatrix, this.subMatrix);
    this.drawMorphLayer(this.baseRing, this.tmpMatrix, cw, transition);

    // 8. 3D 金属彩球与水晶棱镜（标准 Alpha 混合呈现真实金属反光层次）
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    {
      const p = this.ornamentProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.mv, false, this.mvMatrix);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      gl.uniform1f(p.u.time, t);
      gl.uniform4f(p.u.weights, cw[0], cw[1], cw[2], cw[3]);
      gl.uniform1f(p.u.transition, transition);
      gl.uniform1f(p.u.pixelRatio, this.pixelRatio);
      this.bindAttribs([
        { loc: p.a.treePos, buf: this.ornaments.bufs.treePos, size: 3 },
        { loc: p.a.galaxyPos, buf: this.ornaments.bufs.galaxyPos, size: 3 },
        { loc: p.a.plaquePos, buf: this.ornaments.bufs.plaquePos, size: 3 },
        { loc: p.a.heartPos, buf: this.ornaments.bufs.heartPos, size: 3 },
        { loc: p.a.color, buf: this.ornaments.bufs.color, size: 3 },
        { loc: p.a.meta, buf: this.ornaments.bufs.meta, size: 4 }
      ]);
      gl.drawArrays(gl.POINTS, 0, this.ornaments.count);
    }

    // 9. 祝福环柔光「Merry Christmas」文字层 + 12 枚漂浮星愿挂片
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    if (plaqueW > 0.015) {
      const smooth = plaqueW * plaqueW * (3 - 2 * plaqueW);

      // 9a. 高清柔光文字底晕层（与星钻文字粒子叠合，确保任何机型都清晰梦幻）
      if (this.textTexture) {
        const textPulse = 0.88 + 0.14 * Math.sin(t * 1.9);
        mat4FromTRS(this.subMatrix, 0, PLAQUE_CENTER_Y, 0.08, 0, 0, 0, 1, 1, 1);
        mat4Multiply(this.tmpMatrix, this.mvMatrix, this.subMatrix);

        const tp = this.textPlaneProg;
        gl.useProgram(tp.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.textTexture);
        gl.uniformMatrix4fv(tp.u.mv, false, this.tmpMatrix);
        gl.uniformMatrix4fv(tp.u.proj, false, this.projMatrix);
        gl.uniform2f(tp.u.halfSize, this.textWorldHalfW, this.textWorldHalfH);
        gl.uniform1i(tp.u.texture, 0);
        gl.uniform1f(tp.u.opacity, smooth * 0.84 * textPulse);
        this.bindAttribs([{ loc: tp.a.corner, buf: this.quadBuf, size: 2 }]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }

      // 9b. 12 枚漂浮微光星愿挂片
      const expand = 0.72 + smooth * 0.28;
      const p = this.cardProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      this.bindAttribs([{ loc: p.a.corner, buf: this.quadBuf, size: 2 }]);

      for (let i = 0; i < this.plaqueCards.length; i++) {
        const s = this.plaqueCards[i];
        const curAngle = s.angle + t * s.speed * 0.45;
        const cx = Math.cos(curAngle) * s.rx * expand;
        const cy = PLAQUE_CENTER_Y + Math.sin(curAngle) * s.ry * expand + Math.sin(t * 1.4 + s.phase) * 0.22;
        const cz = s.z + Math.sin(curAngle * 2.0 + s.phase) * 0.6;
        const rz = s.tilt + Math.sin(t * 1.2 + s.phase) * 0.15;
        const ry = Math.sin(t * 0.9 + s.phase) * 0.35;

        mat4FromTRS(this.subMatrix, cx, cy, cz, 0, ry, rz, s.scale, s.scale, 1);
        mat4Multiply(this.tmpMatrix, this.mvMatrix, this.subMatrix);

        const twinkle = 0.52 + 0.48 * Math.sin(t * 2.4 + s.phase);
        gl.uniformMatrix4fv(p.u.mv, false, this.tmpMatrix);
        gl.uniform3f(p.u.color, s.color[0], s.color[1], s.color[2]);
        gl.uniform1f(p.u.opacity, smooth * 0.7 * twinkle);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    }

    // 10. 树顶立体 3D 五角星 + 环绕金尘 + 呼吸十字星芒光晕
    const starY = TREE_TOP_Y * cw[0] + 0.25 * cw[1] + PLAQUE_RING_TOP_Y * plaqueW + 5.25 * cw[3] + Math.sin(t * 1.9) * 0.13;
    const starScale = 1.0 * cw[0] + 1.3 * cw[1] + 0.52 * plaqueW + 0.88 * cw[3];
    const pulse = 1.0 + 0.12 * Math.sin(t * 3.1);

    // 10a. 环绕金尘
    {
      const dustScale = 1.0 * cw[0] + 2.6 * cw[1] + 0.75 * plaqueW + 1.45 * cw[3];
      mat4FromTRS(this.subMatrix, 0, starY, 0, t * 0.28, -t * 0.55, 0, dustScale, dustScale, dustScale);
      mat4Multiply(this.tmpMatrix, this.mvMatrix, this.subMatrix);

      const p = this.simpleStarProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.mv, false, this.tmpMatrix);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      gl.uniform1f(p.u.pixelRatio, this.pixelRatio);
      gl.uniform1f(p.u.pointSize, 2.0);
      gl.uniform1f(p.u.time, t);
      gl.uniform1f(p.u.opacity, 0.88);
      this.bindAttribs([
        { loc: p.a.pos, buf: this.crownDust.posBuf, size: 3 },
        { loc: p.a.color, buf: this.crownDust.colBuf, size: 3 },
        { loc: p.a.seed, buf: this.crownDust.seedBuf, size: 1 }
      ]);
      gl.drawArrays(gl.POINTS, 0, this.crownDust.count);
    }

    // 10b. 呼吸十字星芒光晕 Billboard
    {
      const haloScale = (2.1 * cw[0] + 4.0 * cw[1] + 1.45 * plaqueW + 2.6 * cw[3]) * pulse;
      mat4FromTRS(this.subMatrix, 0, starY, 0, 0, 0, 0, 1, 1, 1);
      mat4Multiply(this.tmpMatrix, this.mvMatrix, this.subMatrix);

      const p = this.haloProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.mv, false, this.tmpMatrix);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      gl.uniform1f(p.u.scale, haloScale);
      gl.uniform3f(p.u.color, this.theme.starColor[0], this.theme.starColor[1], this.theme.starColor[2]);
      gl.uniform1f(p.u.opacity, 0.85);
      gl.uniform1f(p.u.time, t);
      this.bindAttribs([{ loc: p.a.corner, buf: this.quadBuf, size: 2 }]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // 10c. 立体 3D 五角星实体网格（开启深度测试保证正反面立体层次）
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    {
      mat4FromTRS(
        this.subMatrix,
        0, starY, 0,
        0, t * 0.95, Math.sin(t * 1.2) * 0.08,
        starScale, starScale, starScale
      );
      mat4Multiply(this.tmpMatrix, this.mvMatrix, this.subMatrix);

      const p = this.starProg;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u.mv, false, this.tmpMatrix);
      gl.uniformMatrix4fv(p.u.proj, false, this.projMatrix);
      gl.uniform3f(p.u.color, this.theme.starColor[0], this.theme.starColor[1], this.theme.starColor[2]);
      gl.uniform1f(p.u.pulse, pulse);
      this.bindAttribs([
        { loc: p.a.pos, buf: this.starMesh.posBuf, size: 3 },
        { loc: p.a.normal, buf: this.starMesh.normalBuf, size: 3 }
      ]);
      gl.drawArrays(gl.TRIANGLES, 0, this.starMesh.vertexCount);
    }
  }

  dispose() {
    this.pause();
    const gl = this.gl;
    if (!gl) return;
    for (let i = 0; i < this.buffersToDispose.length; i++) {
      gl.deleteBuffer(this.buffersToDispose[i]);
    }
    for (let i = 0; i < this.programsToDispose.length; i++) {
      gl.deleteProgram(this.programsToDispose[i]);
    }
    if (this.textTexture) {
      gl.deleteTexture(this.textTexture);
      this.textTexture = null;
    }
    this.buffersToDispose = [];
    this.programsToDispose = [];
  }
}

module.exports = { ChristmasEngine };
