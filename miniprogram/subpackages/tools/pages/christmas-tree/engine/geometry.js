/**
 * 程序化 3D 几何与粒子数据生成器
 * - 8 层立体松枝圣诞树 / 4 旋臂银河 / Merry Christmas 星尘祝福环 / 3D 心形曲面
 * - 支持离屏 Canvas 文字像素采样 + 矢量笔画兜底（零依赖，全机型 100% 显示文字）
 */

const { applyEulerXYZ, hexToRgb01 } = require('./math3d');

const TREE_HEIGHT = 12.6;
const TREE_BASE_Y = -5.7;
const TREE_MAX_RADIUS = 4.65;
const PLAQUE_CENTER_Y = 0.75;
const PLAQUE_RING_TOP_Y = 5.35;
const TREE_TOP_Y = TREE_BASE_Y + TREE_HEIGHT + 0.42;

/** 经典饱满 3D 心形曲面采样 */
function sampleHeart3D(surfaceBias) {
  const t = Math.random() * Math.PI * 2;
  const sinT = Math.sin(t);
  const hx = 16 * sinT * sinT * sinT;
  const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);

  const fill = Math.random() < surfaceBias
    ? 0.76 + 0.24 * Math.pow(Math.random(), 0.45)
    : Math.pow(Math.random(), 0.62) * 0.85;

  const scale = 0.34;
  const x = hx * scale * fill;
  const y = hy * scale * fill + 0.85;

  const thicknessMax = 2.65 * Math.sqrt(Math.max(0.02, 1 - fill * fill * 0.92));
  const zSign = Math.random() < 0.5 ? -1 : 1;
  const zShell = Math.random() < 0.75 ? 0.65 + 0.35 * Math.random() : Math.random() * 0.7;
  const z = zSign * thicknessMax * zShell;

  return { x, y, z, edgeFactor: fill };
}

/** 轻量矢量笔画定义（用于在设备无法读取 2D Canvas 像素时兜底，同时可光栅化柔光纹理） */
const FALLBACK_GLYPHS = {
  M: [[[0, 0], [0, 1]], [[0, 1], [0.5, 0.36]], [[0.5, 0.36], [1, 1]], [[1, 1], [1, 0]]],
  e: [[[0.14, 0.38], [0.88, 0.38]], [[0.88, 0.38], [0.82, 0.62]], [[0.82, 0.62], [0.46, 0.7]], [[0.46, 0.7], [0.14, 0.52]], [[0.14, 0.52], [0.14, 0.16]], [[0.14, 0.16], [0.5, 0.02]], [[0.5, 0.02], [0.88, 0.12]]],
  r: [[[0.2, 0], [0.2, 0.68]], [[0.2, 0.48], [0.5, 0.68]], [[0.5, 0.68], [0.84, 0.62]]],
  y: [[[0.12, 0.68], [0.5, 0.12]], [[0.88, 0.68], [0.36, -0.26]]],
  C: [[[0.9, 0.84], [0.55, 1]], [[0.55, 1], [0.16, 0.78]], [[0.16, 0.78], [0.16, 0.22]], [[0.16, 0.22], [0.55, 0]], [[0.55, 0], [0.9, 0.16]]],
  h: [[[0.18, 0], [0.18, 1]], [[0.18, 0.52], [0.54, 0.68]], [[0.54, 0.68], [0.84, 0.48]], [[0.84, 0.48], [0.84, 0]]],
  i: [[[0.5, 0], [0.5, 0.62]], [[0.48, 0.84], [0.52, 0.9]]],
  s: [[[0.84, 0.6], [0.5, 0.7]], [[0.5, 0.7], [0.18, 0.56]], [[0.18, 0.56], [0.22, 0.4]], [[0.22, 0.4], [0.78, 0.3]], [[0.78, 0.3], [0.84, 0.14]], [[0.84, 0.14], [0.5, 0]], [[0.5, 0], [0.14, 0.1]]],
  t: [[[0.46, 0.94], [0.46, 0.1]], [[0.46, 0.1], [0.76, 0.02]], [[0.2, 0.64], [0.78, 0.64]]],
  m: [[[0.06, 0], [0.06, 0.68]], [[0.06, 0.52], [0.3, 0.68]], [[0.3, 0.68], [0.5, 0.48]], [[0.5, 0.48], [0.5, 0]], [[0.5, 0.52], [0.74, 0.68]], [[0.74, 0.68], [0.94, 0.48]], [[0.94, 0.48], [0.94, 0]]],
  a: [[[0.2, 0.58], [0.54, 0.68]], [[0.54, 0.68], [0.82, 0.5]], [[0.82, 0.5], [0.82, 0]], [[0.82, 0.36], [0.3, 0.36]], [[0.3, 0.36], [0.16, 0.18]], [[0.16, 0.18], [0.42, 0]], [[0.42, 0], [0.82, 0.12]]]
};

const TEXT_WORLD_W = 9.0;
const TEXT_WORLD_H = 4.5;

/** 纯 JS 矢量笔画兜底：同时生成粒子坐标与柔和发光 RGBA 纹理 */
function buildFallbackMerryAssets(sampleCount) {
  const W = 512;
  const H = 256;
  const segments = [];

  const addWord = (word, centerY, charW, charH, gap) => {
    const totalW = word.length * charW + (word.length - 1) * gap;
    let startX = -totalW * 0.5;
    for (let c = 0; c < word.length; c++) {
      const ch = word[c];
      const strokes = FALLBACK_GLYPHS[ch];
      if (strokes) {
        for (let s = 0; s < strokes.length; s++) {
          const [a, b] = strokes[s];
          segments.push([
            startX + a[0] * charW, centerY + (a[1] - 0.5) * charH,
            startX + b[0] * charW, centerY + (b[1] - 0.5) * charH
          ]);
        }
      }
      startX += charW + gap;
    }
  };

  addWord('Merry', PLAQUE_CENTER_Y + 0.88, 0.78, 1.24, 0.22);
  addWord('Christmas', PLAQUE_CENTER_Y - 0.78, 0.7, 1.12, 0.16);

  // 1. 采样 3D 星钻粒子点
  const points = [];
  for (let i = 0; i < sampleCount; i++) {
    const seg = segments[Math.floor(Math.random() * segments.length)];
    const t = Math.random();
    const x = seg[0] + (seg[2] - seg[0]) * t + (Math.random() - 0.5) * 0.06;
    const y = seg[1] + (seg[3] - seg[1]) * t + (Math.random() - 0.5) * 0.06;
    const z = (Math.random() - 0.5) * 0.14;
    points.push([x, y, z]);
  }

  // 2. 光栅化带柔光外晕的 RGBA 纹理（纯 JS 写入 Uint8Array，零平台依赖）
  const field = new Float32Array(W * H);
  const brushR = 8;
  const stamp = (px, py) => {
    const ix0 = Math.max(0, Math.floor(px - brushR));
    const ix1 = Math.min(W - 1, Math.ceil(px + brushR));
    const iy0 = Math.max(0, Math.floor(py - brushR));
    const iy1 = Math.min(H - 1, Math.ceil(py + brushR));
    for (let y = iy0; y <= iy1; y++) {
      const dy = y - py;
      for (let x = ix0; x <= ix1; x++) {
        const dx = x - px;
        const d2 = dx * dx + dy * dy;
        if (d2 > brushR * brushR) continue;
        const val = Math.exp(-d2 / 14.0) * 0.92 + Math.exp(-d2 / 48.0) * 0.32;
        const idx = y * W + x;
        if (val > field[idx]) field[idx] = val;
      }
    }
  };

  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    const x0 = (seg[0] / TEXT_WORLD_W + 0.5) * W;
    const y0 = (0.5 - (seg[1] - PLAQUE_CENTER_Y) / TEXT_WORLD_H) * H;
    const x1 = (seg[2] / TEXT_WORLD_W + 0.5) * W;
    const y1 = (0.5 - (seg[3] - PLAQUE_CENTER_Y) / TEXT_WORLD_H) * H;
    const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.2));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      stamp(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
  }

  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const v = Math.min(1, field[i]);
    if (v <= 0.01) continue;
    const core = Math.pow(v, 0.75);
    rgba[i * 4] = Math.min(255, Math.round((0.86 + 0.14 * core) * 255));
    rgba[i * 4 + 1] = Math.min(255, Math.round((0.93 + 0.07 * core) * 255));
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = Math.min(255, Math.round(v * 255));
  }

  return {
    points,
    texture: { width: W, height: H, data: rgba }
  };
}

/**
 * 优先使用真实 <canvas type="2d">（或 OffscreenCanvas）采样高清衬线体
 * 并同步生成「星钻粒子坐标 + 柔光文字底晕 RGBA 纹理」；异常自动无缝降级到矢量光栅化
 */
function buildMerryChristmasTextAssets(sampleCount, helperCanvas) {
  const W = 512;
  const H = 256;

  try {
    let canvas = helperCanvas || null;
    if (!canvas && typeof wx !== 'undefined' && typeof wx.createOffscreenCanvas === 'function') {
      canvas = wx.createOffscreenCanvas({ type: '2d', width: W, height: H });
    }
    if (canvas) {
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // 1. 干净绘制实心字，用于精准采样文字粒子像素
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        let fontSize = 70;
        ctx.font = `bold ${fontSize}px Georgia, serif`;
        const measured = ctx.measureText ? ctx.measureText('Christmas').width : 0;
        if (measured > W * 0.86) {
          fontSize = Math.max(40, Math.floor((fontSize * W * 0.86) / measured));
          ctx.font = `bold ${fontSize}px Georgia, serif`;
        }

        ctx.fillText('Merry', W / 2, H * 0.34);
        ctx.fillText('Christmas', W / 2, H * 0.68);

        const maskImg = ctx.getImageData(0, 0, W, H);
        const maskData = maskImg && maskImg.data;
        const validPixels = [];
        if (maskData && maskData.length === W * H * 4) {
          for (let y = 0; y < H; y += 2) {
            for (let x = 0; x < W; x += 2) {
              const base = (y * W + x) * 4;
              if (maskData[base + 3] > 90 && (maskData[base] + maskData[base + 1] + maskData[base + 2]) > 240) {
                validPixels.push([x, y]);
              }
            }
          }
        }

        const totalSampledGrid = (W / 2) * (H / 2);
        const coverage = validPixels.length / totalSampledGrid;
        // 合理占比校验（0.8% ~ 45%），排除 iOS 个别异常导致全空或整屏污染
        if (validPixels.length > 260 && coverage > 0.008 && coverage < 0.45) {
          const points = [];
          for (let i = 0; i < sampleCount; i++) {
            const pair = validPixels[Math.floor(Math.random() * validPixels.length)];
            const wxPos = (pair[0] / W - 0.5) * TEXT_WORLD_W + (Math.random() - 0.5) * 0.03;
            const wyPos = (0.5 - pair[1] / H) * TEXT_WORLD_H + PLAQUE_CENTER_Y + (Math.random() - 0.5) * 0.03;
            const wzPos = (Math.random() - 0.5) * 0.14;
            points.push([wxPos, wyPos, wzPos]);
          }

          // 2. 重绘带银蓝梦幻外光晕 + 暖白星钻字芯的高清柔光纹理
          ctx.clearRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `bold ${fontSize}px Georgia, serif`;

          ctx.save();
          ctx.shadowColor = 'rgba(176, 220, 255, 0.95)';
          ctx.shadowBlur = 18;
          ctx.fillStyle = 'rgba(218, 238, 255, 0.62)';
          ctx.fillText('Merry', W / 2, H * 0.34);
          ctx.fillText('Christmas', W / 2, H * 0.68);
          ctx.restore();

          ctx.save();
          ctx.shadowColor = 'rgba(255, 248, 228, 0.9)';
          ctx.shadowBlur = 6;
          const grad = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.84);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          grad.addColorStop(0.5, 'rgba(232, 245, 255, 0.92)');
          grad.addColorStop(1, 'rgba(255, 242, 214, 0.95)');
          ctx.fillStyle = grad;
          ctx.fillText('Merry', W / 2, H * 0.34);
          ctx.fillText('Christmas', W / 2, H * 0.68);
          ctx.restore();

          const glowImg = ctx.getImageData(0, 0, W, H);
          const rgba = new Uint8Array(glowImg.data.length);
          rgba.set(glowImg.data);

          return {
            points,
            texture: { width: W, height: H, data: rgba }
          };
        }
      }
    }
  } catch (err) {
    console.warn('2D Canvas 文字采样降级为矢量柔光光栅化', err);
  }

  return buildFallbackMerryAssets(sampleCount);
}

/** 1. 生成主粒子层（圣诞树松枝 / 4 旋臂银河 / Merry Christmas 祝福环 / 3D 爱心） */
function createFoliageData(count, theme, helperCanvas) {
  const treePosH = new Float32Array(count * 4);
  const galaxyPos = new Float32Array(count * 3);
  const plaquePos = new Float32Array(count * 3);
  const heartPos = new Float32Array(count * 3);

  const treeColor = new Float32Array(count * 3);
  const galaxyColor = new Float32Array(count * 3);
  const plaqueColor = new Float32Array(count * 3);
  const heartColor = new Float32Array(count * 3);
  const params = new Float32Array(count * 4);

  const treeRole = new Uint8Array(count);
  const galaxyRole = new Uint8Array(count);

  const textParticleCount = Math.floor(count * 0.3);
  const textAssets = buildMerryChristmasTextAssets(textParticleCount, helperCanvas);
  const textPoints = textAssets.points;

  for (let i = 0; i < count; i++) {
    // === 圣诞树坐标 ===
    const u = Math.random();
    const hNorm = 1.0 - Math.pow(u, 0.56);
    const yBase = TREE_BASE_Y + hNorm * TREE_HEIGHT;
    const tierPhase = hNorm * 8.2 * Math.PI * 2.0;
    const tierWave = 0.84 + 0.2 * Math.pow(0.5 + 0.5 * Math.sin(tierPhase - 0.8), 1.4);
    const angle = Math.random() * Math.PI * 2.0;
    const branchLobes = 0.9 + 0.14 * Math.sin(angle * 7.0 + hNorm * 14.0);
    const coneR = Math.pow(1.0 - hNorm, 0.88) * TREE_MAX_RADIUS * tierWave * branchLobes;

    const radialFactor = Math.random() < 0.76
      ? 0.62 + 0.38 * Math.pow(Math.random(), 0.5)
      : Math.pow(Math.random(), 0.7) * 0.68;

    const r = coneR * radialFactor;
    const droop = -radialFactor * (1.0 - hNorm) * 0.42;

    treePosH[i * 4] = Math.cos(angle) * r + (Math.random() - 0.5) * 0.14;
    treePosH[i * 4 + 1] = yBase + droop + (Math.random() - 0.5) * 0.16;
    treePosH[i * 4 + 2] = Math.sin(angle) * r + (Math.random() - 0.5) * 0.14;
    treePosH[i * 4 + 3] = hNorm;

    const isSparkLight = radialFactor > 0.78 && Math.random() < 0.15;
    if (isSparkLight) treeRole[i] = 3;
    else if (radialFactor > 0.86) treeRole[i] = 2;
    else if (radialFactor > 0.5) treeRole[i] = 1;
    else treeRole[i] = 0;

    // === 银河星空坐标 ===
    let gx, gy, gz;
    if (Math.random() < 0.72) {
      const armIndex = i % 4;
      const armBaseAngle = (armIndex / 4) * Math.PI * 2.0;
      const radius = 1.6 + Math.pow(Math.random(), 0.72) * 20.0;
      const spinAngle = radius * 0.36;
      const scatter = (0.35 + radius * 0.14) * (Math.random() - 0.5) * 2.2;
      const finalAngle = armBaseAngle + spinAngle + scatter / Math.max(2.0, radius);

      const tilted = applyEulerXYZ(
        Math.cos(finalAngle) * radius + (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * (3.6 * Math.exp(-radius * 0.08) + 1.15),
        Math.sin(finalAngle) * radius + (Math.random() - 0.5) * 1.4,
        0.42, 0.15, -0.34
      );
      gx = tilted[0]; gy = tilted[1]; gz = tilted[2];
      galaxyRole[i] = radius < 5.5 ? 0 : (armIndex % 2 === 0 ? 1 : 2);
    } else {
      const radius = 5.5 + Math.pow(Math.random(), 0.55) * 22.0;
      const theta = Math.random() * Math.PI * 2.0;
      const phi = Math.acos(2.0 * Math.random() - 1.0);
      gx = radius * Math.sin(phi) * Math.cos(theta);
      gy = radius * Math.cos(phi) * 0.82;
      gz = radius * Math.sin(phi) * Math.sin(theta);
      galaxyRole[i] = Math.random() < 0.3 ? 3 : (Math.random() < 0.5 ? 1 : 2);
    }
    galaxyPos[i * 3] = gx;
    galaxyPos[i * 3 + 1] = gy;
    galaxyPos[i * 3 + 2] = gz;

    // === 祝福环：Merry Christmas 文字 + 蓬松椭圆星尘环 ===
    let px = 0, py = 0, pz = 0;
    let pCol;
    if (i < textParticleCount) {
      const pt = textPoints[i];
      px = pt[0]; py = pt[1]; pz = pt[2];
      pCol = Math.random() < 0.72 ? [0.95, 0.98, 1.0] : [1.0, 0.94, 0.82];
    } else {
      const theta = Math.random() * Math.PI * 2;
      if (Math.random() < 0.86) {
        const gauss = (Math.random() + Math.random() + Math.random() - 1.5) * 1.45;
        const baseRx = 6.75 + gauss * 1.35;
        const baseRy = 3.85 + gauss * 0.88;
        const ripple = Math.sin(theta * 5.0 + gauss * 2.0) * 0.18;
        px = Math.cos(theta) * (baseRx + ripple);
        py = PLAQUE_CENTER_Y + Math.sin(theta) * (baseRy + ripple * 0.6);
        pz = (Math.random() + Math.random() - 1.0) * 1.6;
        const distFromCore = Math.abs(gauss);
        if (distFromCore < 0.45) {
          pCol = Math.random() < 0.65 ? [0.78, 0.9, 1.0] : [0.98, 0.99, 1.0];
        } else if (distFromCore < 1.1) {
          pCol = Math.random() < 0.75 ? [0.54, 0.78, 0.98] : [0.98, 0.88, 0.68];
        } else {
          pCol = [0.46, 0.68, 0.94];
        }
      } else {
        const bgR = 9.2 + Math.random() * 13.0;
        px = Math.cos(theta) * bgR * 1.22;
        py = PLAQUE_CENTER_Y + Math.sin(theta) * bgR * 0.74;
        pz = -2.5 - Math.random() * 11.0;
        pCol = Math.random() < 0.6 ? [0.72, 0.86, 1.0] : [1.0, 0.95, 0.84];
      }
    }
    plaquePos[i * 3] = px;
    plaquePos[i * 3 + 1] = py;
    plaquePos[i * 3 + 2] = pz;
    plaqueColor[i * 3] = pCol[0];
    plaqueColor[i * 3 + 1] = pCol[1];
    plaqueColor[i * 3 + 2] = pCol[2];

    // === 3D 梦幻爱心 ===
    const hs = sampleHeart3D(0.76);
    heartPos[i * 3] = hs.x + (Math.random() - 0.5) * 0.12;
    heartPos[i * 3 + 1] = hs.y + (Math.random() - 0.5) * 0.12;
    heartPos[i * 3 + 2] = hs.z + (Math.random() - 0.5) * 0.12;
    let hCol;
    if (hs.edgeFactor > 0.92 && Math.random() < 0.38) hCol = [1.0, 0.93, 0.84];
    else if (hs.edgeFactor > 0.78) hCol = [1.0, 0.48, 0.68];
    else if (hs.edgeFactor > 0.48) hCol = [0.88, 0.24, 0.48];
    else hCol = [0.56, 0.14, 0.42];
    const hj = 0.9 + Math.random() * 0.18;
    heartColor[i * 3] = Math.min(1, hCol[0] * hj);
    heartColor[i * 3 + 1] = Math.min(1, hCol[1] * hj);
    heartColor[i * 3 + 2] = Math.min(1, hCol[2] * hj);

    const isTextParticle = i < textParticleCount;
    const size = isTextParticle
      ? 0.85 + Math.random() * 0.72
      : (isSparkLight ? 1.05 + Math.random() * 1.4 : 0.55 + Math.random() * 0.95);
    const seed = Math.random();
    const delay = Math.min(1.0, Math.max(0.0, (1.0 - hNorm) * 0.55 + Math.random() * 0.45));
    const sparkle = isTextParticle
      ? 0.56 + Math.random() * 0.32
      : (isSparkLight ? 0.88 + Math.random() * 0.12 : (Math.random() < 0.09 ? 0.66 : 0.12));

    params[i * 4] = size;
    params[i * 4 + 1] = seed;
    params[i * 4 + 2] = delay;
    params[i * 4 + 3] = sparkle;
  }

  const data = {
    count,
    treePosH,
    galaxyPos,
    plaquePos,
    heartPos,
    treeColor,
    galaxyColor,
    plaqueColor,
    heartColor,
    params,
    treeRole,
    galaxyRole,
    textTexture: textAssets.texture,
    textWorldW: TEXT_WORLD_W,
    textWorldH: TEXT_WORLD_H,
    pointScale: 1.06,
    swirlStrength: 2.35,
    pulseFlow: 0.0,
    modeAlpha: [0.3, 0.82, 0.5, 0.3]
  };
  fillFoliageColors(data, theme);
  return data;
}

function fillFoliageColors(data, theme) {
  const treePalette = [theme.treeInner, theme.treeMid, theme.treeTip, theme.treeSpark];
  const galaxyPalette = [theme.galaxyCore, theme.galaxyArmA, theme.galaxyArmB, theme.galaxySpark];
  for (let i = 0; i < data.count; i++) {
    const jitter = 0.88 + ((i * 2654435761) % 1000) / 4200;
    const tc = treePalette[data.treeRole[i]];
    data.treeColor[i * 3] = Math.min(1.0, tc[0] * jitter);
    data.treeColor[i * 3 + 1] = Math.min(1.0, tc[1] * jitter);
    data.treeColor[i * 3 + 2] = Math.min(1.0, tc[2] * jitter);

    const gc = galaxyPalette[data.galaxyRole[i]];
    data.galaxyColor[i * 3] = Math.min(1.0, gc[0] * jitter);
    data.galaxyColor[i * 3 + 1] = Math.min(1.0, gc[1] * jitter);
    data.galaxyColor[i * 3 + 2] = Math.min(1.0, gc[2] * jitter);
  }
}

/** 2. 生成流光星尘丝带层 */
function createRibbonData(count, theme) {
  const treePosH = new Float32Array(count * 4);
  const galaxyPos = new Float32Array(count * 3);
  const plaquePos = new Float32Array(count * 3);
  const heartPos = new Float32Array(count * 3);

  const treeColor = new Float32Array(count * 3);
  const galaxyColor = new Float32Array(count * 3);
  const plaqueColor = new Float32Array(count * 3);
  const heartColor = new Float32Array(count * 3);
  const params = new Float32Array(count * 4);

  const treeRole = new Uint8Array(count);
  const galaxyRole = new Uint8Array(count);

  for (let i = 0; i < count; i++) {
    const strand = i % 2;
    const t = i / count;
    const hNorm = Math.pow(t, 0.92);

    // 树双螺旋
    const angle = hNorm * 5.4 * Math.PI * 2.0 + strand * Math.PI;
    const r = Math.pow(1.0 - hNorm, 0.86) * (TREE_MAX_RADIUS + 0.34) + 0.14;
    const spread = (Math.random() - 0.5) * 0.32;
    const verticalSpread = (Math.random() - 0.5) * 0.28;
    treePosH[i * 4] = Math.cos(angle) * (r + spread);
    treePosH[i * 4 + 1] = TREE_BASE_Y + hNorm * (TREE_HEIGHT - 0.25) + verticalSpread;
    treePosH[i * 4 + 2] = Math.sin(angle) * (r + spread);
    treePosH[i * 4 + 3] = hNorm;

    // 星空双环
    const ringRadius = strand === 0
      ? 11.0 + (Math.random() - 0.5) * 2.8
      : 16.5 + (Math.random() - 0.5) * 3.6;
    const ringAngle = t * Math.PI * 6.0 + strand * 1.8 + (Math.random() - 0.5) * 0.3;
    const gTilted = strand === 0
      ? applyEulerXYZ(Math.cos(ringAngle) * ringRadius, (Math.random() - 0.5) * 1.15, Math.sin(ringAngle) * ringRadius, 0.42, 0.15, -0.34)
      : applyEulerXYZ(Math.cos(ringAngle) * ringRadius, (Math.random() - 0.5) * 1.15, Math.sin(ringAngle) * ringRadius, -0.38, 0.25, 0.45);
    galaxyPos[i * 3] = gTilted[0];
    galaxyPos[i * 3 + 1] = gTilted[1];
    galaxyPos[i * 3 + 2] = gTilted[2];

    // 祝福环银蓝星轨
    const pAngle = t * Math.PI * 4.0 + strand * Math.PI;
    const rx = 6.1 + strand * 1.3 + (Math.random() - 0.5) * 0.9;
    const ry = 3.4 + strand * 0.82 + (Math.random() - 0.5) * 0.62;
    plaquePos[i * 3] = Math.cos(pAngle) * rx;
    plaquePos[i * 3 + 1] = PLAQUE_CENTER_Y + Math.sin(pAngle) * ry;
    plaquePos[i * 3 + 2] = Math.sin(pAngle * 2.0 + strand) * 0.95;
    const pc = strand === 0 ? [0.84, 0.94, 1.0] : [0.98, 0.94, 0.84];
    plaqueColor[i * 3] = pc[0];
    plaqueColor[i * 3 + 1] = pc[1];
    plaqueColor[i * 3 + 2] = pc[2];

    // 爱心丘比特双星环
    const hOrbitR = strand === 0
      ? 7.2 + (Math.random() - 0.5) * 0.85
      : 8.6 + (Math.random() - 0.5) * 1.05;
    const hOrbitAngle = t * Math.PI * 6.0 + strand * Math.PI;
    const hTilted = strand === 0
      ? applyEulerXYZ(Math.cos(hOrbitAngle) * hOrbitR, (Math.random() - 0.5) * 0.45, Math.sin(hOrbitAngle) * hOrbitR, 0.48, 0.2, 0.36)
      : applyEulerXYZ(Math.cos(hOrbitAngle) * hOrbitR, (Math.random() - 0.5) * 0.45, Math.sin(hOrbitAngle) * hOrbitR, -0.44, -0.22, -0.38);
    heartPos[i * 3] = hTilted[0];
    heartPos[i * 3 + 1] = hTilted[1] + 0.7;
    heartPos[i * 3 + 2] = hTilted[2];
    const hc = strand === 0 ? [1.0, 0.82, 0.62] : [1.0, 0.64, 0.86];
    heartColor[i * 3] = hc[0];
    heartColor[i * 3 + 1] = hc[1];
    heartColor[i * 3 + 2] = hc[2];

    treeRole[i] = strand;
    galaxyRole[i] = strand;

    params[i * 4] = 0.78 + Math.random() * 1.2;
    params[i * 4 + 1] = Math.random();
    params[i * 4 + 2] = hNorm * 0.7 + Math.random() * 0.2;
    params[i * 4 + 3] = 0.72 + Math.random() * 0.28;
  }

  const data = {
    count,
    treePosH,
    galaxyPos,
    plaquePos,
    heartPos,
    treeColor,
    galaxyColor,
    plaqueColor,
    heartColor,
    params,
    treeRole,
    galaxyRole,
    pointScale: 1.15,
    swirlStrength: 3.1,
    pulseFlow: 1.0,
    modeAlpha: [0.36, 0.84, 0.44, 0.48]
  };
  fillRibbonColors(data, theme);
  return data;
}

function fillRibbonColors(data, theme) {
  for (let i = 0; i < data.count; i++) {
    const strand = data.treeRole[i];
    const tc = strand === 0 ? theme.ribbonTree : theme.treeSpark;
    const gc = strand === 0 ? theme.ribbonGalaxy : theme.galaxyCore;
    const boost = 0.92 + ((i * 7919) % 100) / 500;
    data.treeColor[i * 3] = Math.min(1.0, tc[0] * boost);
    data.treeColor[i * 3 + 1] = Math.min(1.0, tc[1] * boost);
    data.treeColor[i * 3 + 2] = Math.min(1.0, tc[2] * boost);

    data.galaxyColor[i * 3] = Math.min(1.0, gc[0] * boost);
    data.galaxyColor[i * 3 + 1] = Math.min(1.0, gc[1] * boost);
    data.galaxyColor[i * 3 + 2] = Math.min(1.0, gc[2] * boost);
  }
}

/** 3. 底部星尘法阵层 */
function createBaseRingData(count, theme) {
  const treePosH = new Float32Array(count * 4);
  const galaxyPos = new Float32Array(count * 3);
  const plaquePos = new Float32Array(count * 3);
  const heartPos = new Float32Array(count * 3);

  const treeColor = new Float32Array(count * 3);
  const galaxyColor = new Float32Array(count * 3);
  const plaqueColor = new Float32Array(count * 3);
  const heartColor = new Float32Array(count * 3);
  const params = new Float32Array(count * 4);

  const treeRole = new Uint8Array(count);
  const galaxyRole = new Uint8Array(count);

  const baseY = TREE_BASE_Y - 0.15;
  for (let i = 0; i < count; i++) {
    const ringBand = i % 3;
    const baseRadius = ringBand === 0 ? 4.8 : (ringBand === 1 ? 5.9 : 7.2);
    const r = baseRadius + (Math.random() - 0.5) * (ringBand === 2 ? 2.4 : 0.75);
    const angle = Math.random() * Math.PI * 2.0;

    treePosH[i * 4] = Math.cos(angle) * r;
    treePosH[i * 4 + 1] = baseY + (Math.random() - 0.5) * 0.22;
    treePosH[i * 4 + 2] = Math.sin(angle) * r;
    treePosH[i * 4 + 3] = 0;

    const gr = 14.0 + Math.random() * 13.5;
    const gTheta = angle + (Math.random() - 0.5) * 1.2;
    galaxyPos[i * 3] = Math.cos(gTheta) * gr;
    galaxyPos[i * 3 + 1] = (Math.random() - 0.5) * 17.5;
    galaxyPos[i * 3 + 2] = Math.sin(gTheta) * gr;

    const prX = 8.2 + Math.random() * 4.2;
    const prY = 4.6 + Math.random() * 2.6;
    plaquePos[i * 3] = Math.cos(angle) * prX;
    plaquePos[i * 3 + 1] = PLAQUE_CENTER_Y + Math.sin(angle) * prY;
    plaquePos[i * 3 + 2] = (Math.random() - 0.5) * 4.2 - 1.2;
    plaqueColor[i * 3] = 0.65;
    plaqueColor[i * 3 + 1] = 0.84;
    plaqueColor[i * 3 + 2] = 1.0;

    const hr = 3.2 + Math.random() * 5.6;
    heartPos[i * 3] = Math.cos(angle) * hr;
    heartPos[i * 3 + 1] = -5.1 + (Math.random() - 0.5) * 0.65;
    heartPos[i * 3 + 2] = Math.sin(angle) * hr;
    heartColor[i * 3] = 0.98;
    heartColor[i * 3 + 1] = 0.52;
    heartColor[i * 3 + 2] = 0.74;

    treeRole[i] = ringBand;
    galaxyRole[i] = ringBand;

    params[i * 4] = 0.52 + Math.random() * 0.78;
    params[i * 4 + 1] = Math.random();
    params[i * 4 + 2] = 0.25 + Math.random() * 0.55;
    params[i * 4 + 3] = ringBand === 0 ? 0.56 : 0.2;
  }

  const data = {
    count,
    treePosH,
    galaxyPos,
    plaquePos,
    heartPos,
    treeColor,
    galaxyColor,
    plaqueColor,
    heartColor,
    params,
    treeRole,
    galaxyRole,
    pointScale: 0.98,
    swirlStrength: 1.8,
    pulseFlow: 0.0,
    modeAlpha: [0.38, 0.68, 0.38, 0.4]
  };
  fillBaseRingColors(data, theme);
  return data;
}

function fillBaseRingColors(data, theme) {
  for (let i = 0; i < data.count; i++) {
    const fade = data.treeRole[i] === 0 ? 0.95 : (data.treeRole[i] === 1 ? 0.68 : 0.45);
    data.treeColor[i * 3] = theme.ringColor[0] * fade;
    data.treeColor[i * 3 + 1] = theme.ringColor[1] * fade;
    data.treeColor[i * 3 + 2] = theme.ringColor[2] * fade;

    const gc = data.galaxyRole[i] === 0 ? theme.galaxyArmA : theme.galaxyArmB;
    data.galaxyColor[i * 3] = gc[0] * 0.72;
    data.galaxyColor[i * 3 + 1] = gc[1] * 0.72;
    data.galaxyColor[i * 3 + 2] = gc[2] * 0.72;
  }
}

/** 4. 金属彩球 + 水晶棱镜数据 */
function createOrnamentsData(baubleCount, crystalCount, theme) {
  const count = baubleCount + crystalCount;
  const treePos = new Float32Array(count * 3);
  const galaxyPos = new Float32Array(count * 3);
  const plaquePos = new Float32Array(count * 3);
  const heartPos = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const isCrystal = i >= baubleCount;
    const subIdx = isCrystal ? i - baubleCount : i;
    const subTotal = isCrystal ? crystalCount : baubleCount;

    const ratio = (subIdx + 0.5) / subTotal;
    const hNorm = 0.06 + (1.0 - Math.pow(ratio, 0.62)) * 0.86;
    const angle = subIdx * 2.3999632 + Math.random() * 0.25 + (isCrystal ? 1.1 : 0);
    const tierWave = 0.88 + 0.16 * Math.sin(hNorm * 8.2 * Math.PI * 2.0 - 0.8);
    const r = Math.pow(1.0 - hNorm, 0.88) * TREE_MAX_RADIUS * tierWave * (0.94 + Math.random() * 0.12);

    treePos[i * 3] = Math.cos(angle) * r;
    treePos[i * 3 + 1] = TREE_BASE_Y + hNorm * TREE_HEIGHT - 0.15;
    treePos[i * 3 + 2] = Math.sin(angle) * r;

    const gRadius = 5.0 + Math.random() * 17.0;
    const gAngle = angle * 1.4 + Math.random() * 1.2;
    const gTilted = applyEulerXYZ(
      Math.cos(gAngle) * gRadius,
      (Math.random() - 0.5) * 9.0,
      Math.sin(gAngle) * gRadius,
      0.42, 0.15, -0.34
    );
    galaxyPos[i * 3] = gTilted[0];
    galaxyPos[i * 3 + 1] = gTilted[1];
    galaxyPos[i * 3 + 2] = gTilted[2];

    const pTheta = (subIdx / subTotal) * Math.PI * 2 + Math.random() * 0.25;
    plaquePos[i * 3] = Math.cos(pTheta) * (6.3 + Math.random() * 2.3);
    plaquePos[i * 3 + 1] = PLAQUE_CENTER_Y + Math.sin(pTheta) * (3.4 + Math.random() * 1.4);
    plaquePos[i * 3 + 2] = (Math.random() - 0.5) * 2.1;

    const ht = (subIdx / subTotal) * Math.PI * 2;
    const sinT = Math.sin(ht);
    heartPos[i * 3] = 16 * sinT * sinT * sinT * 0.355;
    heartPos[i * 3 + 1] = (13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht)) * 0.355 + 0.85;
    heartPos[i * 3 + 2] = (i % 2 === 0 ? 1 : -1) * (0.7 + Math.random() * 1.15);

    meta[i * 4] = isCrystal ? 0.72 + Math.random() * 0.55 : 0.85 + Math.random() * 0.5;
    meta[i * 4 + 1] = Math.random() * Math.PI * 2;
    meta[i * 4 + 2] = isCrystal ? 1.0 : 0.0;
    meta[i * 4 + 3] = (Math.random() - 0.5) * 2.0;
  }

  const data = { count, baubleCount, treePos, galaxyPos, plaquePos, heartPos, colors, meta };
  fillOrnamentColors(data, theme);
  return data;
}

function fillOrnamentColors(data, theme) {
  const palette = theme.ornamentColors;
  for (let i = 0; i < data.count; i++) {
    const isCrystal = i >= data.baubleCount;
    const hex = palette[(i + (isCrystal ? 2 : 0)) % palette.length];
    const rgb = hexToRgb01(hex);
    if (isCrystal) {
      data.colors[i * 3] = rgb[0] * 0.65 + 0.35;
      data.colors[i * 3 + 1] = rgb[1] * 0.65 + 0.35;
      data.colors[i * 3 + 2] = rgb[2] * 0.65 + 0.35;
    } else {
      data.colors[i * 3] = rgb[0];
      data.colors[i * 3 + 1] = rgb[1];
      data.colors[i * 3 + 2] = rgb[2];
    }
  }
}

/** 5. 立体 3D 五角星三角网格（前后双棱锥 20 个面，带每面精确法线） */
function createStar3DMesh() {
  const points = 5;
  const outerR = 0.82;
  const innerR = 0.36;
  const depth = 0.28;

  const ring = [];
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = i * step + Math.PI / 2;
    ring.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
  }

  const positions = [];
  const normals = [];
  const pushTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };

  const front = [0, 0, depth];
  const back = [0, 0, -depth];
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    pushTri(front, p1, p2);
    pushTri(back, p2, p1);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    vertexCount: positions.length / 3
  };
}

/** 6. 飘雪 + 深空星海 + 树顶环绕金尘 + 12 枚星愿挂片种子 */
function createAtmosphereData(snowCount, bgStarCount, dustCount) {
  const snowPos = new Float32Array(snowCount * 3);
  const snowMeta = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 44;
    snowPos[i * 3 + 1] = (Math.random() - 0.5) * 34;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    snowMeta[i * 3] = 0.55 + Math.random() * 1.15;
    snowMeta[i * 3 + 1] = 0.55 + Math.random() * 1.25;
    snowMeta[i * 3 + 2] = Math.random();
  }

  const tints = [
    [0.8, 0.86, 1.0],
    [1.0, 0.96, 0.86],
    [0.62, 0.77, 1.0],
    [0.9, 0.84, 1.0]
  ];
  const bgPos = new Float32Array(bgStarCount * 3);
  const bgCol = new Float32Array(bgStarCount * 3);
  const bgSeed = new Float32Array(bgStarCount);
  for (let i = 0; i < bgStarCount; i++) {
    const r = 38 + Math.random() * 52;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    bgPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    bgPos[i * 3 + 1] = r * Math.cos(phi);
    bgPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = tints[i % tints.length];
    const b = 0.45 + Math.random() * 0.55;
    bgCol[i * 3] = c[0] * b;
    bgCol[i * 3 + 1] = c[1] * b;
    bgCol[i * 3 + 2] = c[2] * b;
    bgSeed[i] = Math.random();
  }

  const dustPos = new Float32Array(dustCount * 3);
  const dustCol = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const r = 0.55 + Math.random() * 1.45;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    dustPos[i * 3 + 1] = r * Math.cos(phi);
    dustPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    dustCol[i * 3] = 1.0;
    dustCol[i * 3 + 1] = 0.92;
    dustCol[i * 3 + 2] = 0.65;
    dustSeed[i] = Math.random();
  }

  const plaqueCards = [];
  for (let i = 0; i < 12; i++) {
    const colHex = i % 3 === 0 ? 0xe8f3ff : (i % 3 === 1 ? 0xfff6e5 : 0xdbeafe);
    plaqueCards.push({
      angle: (i / 12) * Math.PI * 2 + 0.22,
      rx: 6.6 + (i % 3) * 0.72,
      ry: 3.65 + ((i + 1) % 3) * 0.42,
      z: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 3) * 0.45),
      phase: Math.random() * Math.PI * 2,
      speed: 0.12 + (i % 3) * 0.04,
      tilt: (Math.random() - 0.5) * 0.45,
      scale: 0.74 + (i % 4) * 0.16,
      color: hexToRgb01(colHex)
    });
  }

  return {
    snow: { count: snowCount, pos: snowPos, meta: snowMeta },
    bgStars: { count: bgStarCount, pos: bgPos, col: bgCol, seed: bgSeed },
    crownDust: { count: dustCount, pos: dustPos, col: dustCol, seed: dustSeed },
    plaqueCards
  };
}

module.exports = {
  TREE_HEIGHT,
  TREE_BASE_Y,
  TREE_MAX_RADIUS,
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
};
