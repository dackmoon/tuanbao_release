/**
 * WebGL 1.0 GLSL 着色器集合
 * 完整实现四态 GPU 涡流形变、四芒星芒、金属彩球与水晶棱镜反射、
 * 立体五角星与呼吸光晕、冬夜飘雪及深空星海。
 */

const FRAG_PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

/** 1. 四态梦幻粒子着色器（树叶 / 丝带 / 底部星环） */
const MORPH_PARTICLE_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uTime;
uniform vec4 uWeights;
uniform float uTransition;
uniform float uPixelRatio;
uniform float uPointScale;
uniform float uSwirlStrength;
uniform float uPulseFlow;
uniform vec4 uModeAlpha;

attribute vec4 aTreePosH;   // xyz: 树坐标, w: heightRatio
attribute vec3 aGalaxyPos;
attribute vec3 aPlaquePos;
attribute vec3 aHeartPos;
attribute vec3 aTreeColor;
attribute vec3 aGalaxyColor;
attribute vec3 aPlaqueColor;
attribute vec3 aHeartColor;
attribute vec4 aParams;     // x: size, y: seed, z: delay, w: sparkle

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;
varying float vTwinkle;
varying float vSpread;

void main() {
  vec4 w = uWeights;
  vec3 treePos = aTreePosH.xyz;
  float heightRatio = aTreePosH.w;
  float aSize = aParams.x;
  float aSeed = aParams.y;
  float aDelay = aParams.z;
  float aSparkle = aParams.w;

  // 四态位置加权融合
  vec3 pos =
    treePos * w.x +
    aGalaxyPos * w.y +
    aPlaquePos * w.z +
    aHeartPos * w.w;

  // 切换中段螺旋魔法漩涡
  float swirlEnvelope = uTransition * (0.65 + 0.35 * sin(aDelay * 3.14159));
  float swirlAngle = swirlEnvelope * uSwirlStrength * (0.5 + aSeed * 0.9);
  float cs = cos(swirlAngle);
  float sn = sin(swirlAngle);
  pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
  pos.y += swirlEnvelope * (aSeed - 0.5) * 2.4;

  // 1) 圣诞树呼吸微动
  float treeBreath = w.x * 0.05;
  pos.x += sin(uTime * 1.4 + aSeed * 12.0 + treePos.y * 0.7) * treeBreath;
  pos.z += cos(uTime * 1.3 + aSeed * 10.0 + treePos.y * 0.7) * treeBreath;

  // 2) 银河深空漂移
  float galaxyDrift = w.y * 0.32;
  pos.x += sin(uTime * 0.45 + aSeed * 19.0) * galaxyDrift;
  pos.y += cos(uTime * 0.38 + aSeed * 23.0) * galaxyDrift;
  pos.z += sin(uTime * 0.41 + aSeed * 17.0) * galaxyDrift;

  // 3) 星尘祝福环轻盈微摆
  float plaqueFloat = w.z * 0.12;
  pos.x += sin(uTime * 0.8 + aSeed * 14.0) * plaqueFloat;
  pos.y += cos(uTime * 1.05 + aSeed * 11.0) * plaqueFloat;

  // 4) 爱心双拍心跳呼吸脉动 (lub-dub)
  if (w.w > 0.01) {
    float beatPhase = fract(uTime * 0.92);
    float lub = exp(-pow((beatPhase - 0.14) / 0.065, 2.0));
    float dub = exp(-pow((beatPhase - 0.31) / 0.08, 2.0)) * 0.62;
    float pulse = (lub + dub) * 0.055 * w.w;
    pos *= (1.0 + pulse);
    pos.y += sin(uTime * 1.1 + aSeed * 9.0) * 0.06 * w.w;
  }

  // 双螺旋丝带流光波
  float flowWave = 0.0;
  if (uPulseFlow > 0.5) {
    float wavePos = fract(uTime * 0.24 - heightRatio * 1.35);
    flowWave = smoothstep(0.0, 0.12, wavePos) * (1.0 - smoothstep(0.12, 0.32, wavePos));
  }

  float twinkleFreq = mix(2.0, 3.8, aSparkle);
  float twinkle = 0.5 + 0.5 * sin(uTime * twinkleFreq + aSeed * 62.8318);
  vTwinkle = twinkle;

  float spreadFactor = w.y + w.z * 0.65 + w.w * 0.45;
  vSpread = spreadFactor;
  vSparkle = max(aSparkle, spreadFactor * 0.36);

  vec3 baseColor =
    aTreeColor * w.x +
    aGalaxyColor * w.y +
    aPlaqueColor * w.z +
    aHeartColor * w.w;

  baseColor += vec3(0.18, 0.14, 0.09) * swirlEnvelope * 0.38;
  baseColor += vec3(0.45, 0.36, 0.20) * flowWave * 0.65;
  vColor = baseColor;

  float baseOpacity = dot(w, uModeAlpha);
  float sparkBoost = mix(1.0, 2.2, smoothstep(0.58, 1.0, aSparkle));
  vAlpha = baseOpacity * sparkBoost * mix(0.65, 1.0, twinkle) * (1.0 + flowWave * 0.65);

  vec4 mvPosition = uModelViewMatrix * vec4(pos, 1.0);
  gl_Position = uProjectionMatrix * mvPosition;

  float sizeMorphBoost =
    w.x * 1.0 +
    w.y * 1.62 +
    w.z * 1.26 +
    w.w * 1.14 +
    swirlEnvelope * 0.24 +
    flowWave * 0.38;

  float twinkleSize = mix(0.86, 1.22, twinkle);
  float pointSize = aSize * uPointScale * sizeMorphBoost * twinkleSize * uPixelRatio;

  gl_PointSize = clamp(pointSize * (34.0 / max(1.0, -mvPosition.z)), 1.8, 52.0);
}
`;

const MORPH_PARTICLE_FRAGMENT = `
${FRAG_PRECISION}

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;
varying float vTwinkle;
varying float vSpread;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float dist = length(uv);
  if (dist > 0.5) discard;

  // 晶莹星点核心 + 拟真软泛光外晕（替代多 Pass Bloom，兼顾电影通透感与手机 60fps）
  float core = exp(-dist * dist * 30.0);
  float halo = pow(max(0.0, 1.0 - dist * 2.0), 2.35) * 0.56;

  float starRay = 0.0;
  if (vSparkle > 0.54) {
    float rx = exp(-abs(uv.y) * 30.0) * exp(-abs(uv.x) * 7.0);
    float ry = exp(-abs(uv.x) * 30.0) * exp(-abs(uv.y) * 7.0);
    starRay = (rx + ry) * (vSparkle - 0.5) * 1.35 * (0.4 + 0.6 * vTwinkle) * 0.8;
  }

  float intensity = core * 0.94 + halo + starRay;
  float whiteCore = (0.14 + vSparkle * 0.28 + vSpread * 0.14) * core;
  vec3 finalColor = vColor * (0.96 + core * 0.42) + vec3(1.0, 0.97, 0.92) * (whiteCore + starRay * 0.5);
  float alpha = clamp(intensity * vAlpha, 0.0, 0.96);

  gl_FragColor = vec4(finalColor, alpha);
}
`;

/** 2. 3D 金属彩球 & 水晶棱镜挂件着色器（单 DrawCall 拟真球面光照反射） */
const ORNAMENT_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uTime;
uniform vec4 uWeights;
uniform float uTransition;
uniform float uPixelRatio;

attribute vec3 aTreePos;
attribute vec3 aGalaxyPos;
attribute vec3 aPlaquePos;
attribute vec3 aHeartPos;
attribute vec3 aColor;
attribute vec4 aMeta; // x: scale, y: seed, z: kind (0=金属球, 1=水晶棱镜), w: rotSpeed

varying vec3 vColor;
varying float vKind;
varying float vSeed;
varying float vPulse;

void main() {
  vec4 w = uWeights;
  vec3 pos =
    aTreePos * w.x +
    aGalaxyPos * w.y +
    aPlaquePos * w.z +
    aHeartPos * w.w;

  if (uTransition > 0.005) {
    float swirl = uTransition * 2.1;
    float cs = cos(swirl);
    float sn = sin(swirl);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
  }

  if (w.w > 0.01) {
    float beatPhase = fract(uTime * 0.92);
    float lub = exp(-pow((beatPhase - 0.14) / 0.065, 2.0));
    float dub = exp(-pow((beatPhase - 0.31) / 0.08, 2.0)) * 0.62;
    pos *= 1.0 + (lub + dub) * 0.055 * w.w;
  }

  pos.y += sin(uTime * 1.1 + aMeta.y) * (0.04 + (1.0 - w.x) * 0.25);

  float pulse = 0.92 + 0.14 * sin(uTime * 2.6 + aMeta.y);
  float modeScale = w.x * 1.0 + w.y * 0.72 + w.z * 0.42 + w.w * 0.68;

  vColor = aColor;
  vKind = aMeta.z;
  vSeed = aMeta.y + uTime * aMeta.w;
  vPulse = pulse;

  vec4 mvPosition = uModelViewMatrix * vec4(pos, 1.0);
  gl_Position = uProjectionMatrix * mvPosition;

  float radius = aMeta.x * modeScale * pulse * 5.2 * uPixelRatio;
  gl_PointSize = clamp(radius * (32.0 / max(1.0, -mvPosition.z)), 4.0, 44.0);
}
`;

const ORNAMENT_FRAGMENT = `
${FRAG_PRECISION}

varying vec3 vColor;
varying float vKind;
varying float vSeed;
varying float vPulse;

void main() {
  vec2 p = (gl_PointCoord - vec2(0.5)) * 2.0;
  float r2 = dot(p, p);

  if (vKind < 0.5) {
    // 3D 金属彩球：真实球面法线 + Blinn-Phong 高光 + 暖色边缘反射 + 外部柔光晕
    if (r2 > 1.0) discard;
    float r = sqrt(r2);
    if (r > 0.78) {
      float outerGlow = pow(max(0.0, 1.0 - (r - 0.78) / 0.22), 2.0) * 0.35;
      gl_FragColor = vec4(vColor * 1.15, outerGlow);
      return;
    }

    vec2 sp = p / 0.78;
    float z = sqrt(max(0.0, 1.0 - dot(sp, sp)));
    vec3 N = normalize(vec3(sp.x, -sp.y, z));
    vec3 L1 = normalize(vec3(0.55, 0.72, 0.65));
    vec3 L2 = normalize(vec3(-0.65, -0.25, 0.45));
    vec3 V = vec3(0.0, 0.0, 1.0);

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    vec3 H = normalize(L1 + V);
    float spec = pow(max(dot(N, H), 0.0), 28.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    vec3 col = vColor * (0.35 + diff1 * 0.85 + diff2 * 0.28)
      + vec3(1.0, 0.98, 0.92) * spec * 1.1
      + mix(vColor, vec3(0.75, 0.88, 1.0), 0.4) * fresnel * 0.5;
    gl_FragColor = vec4(col, 0.96);
  } else {
    // 3D 水晶菱形棱镜：旋转切面折射闪烁
    float c = cos(vSeed * 0.7);
    float s = sin(vSeed * 0.7);
    vec2 rp = mat2(c, -s, s, c) * p;
    float diamond = abs(rp.x) * 1.15 + abs(rp.y) * 0.95;
    if (diamond > 0.98) discard;

    float core = smoothstep(0.95, 0.15, diamond);
    float facet = 0.55 + 0.45 * sin(rp.x * 5.0 - rp.y * 4.0 + vSeed);
    float glint = exp(-diamond * diamond * 10.0) * 0.9 * vPulse;
    vec3 col = mix(vColor, vec3(1.0, 0.98, 1.0), 0.35 + glint * 0.5) * (0.7 + facet * 0.5);
    float alpha = clamp(core * 0.92 + glint * 0.4, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
}
`;

/** 3. 树顶立体 3D 五角星网格着色器 */
const STAR_MESH_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;

attribute vec3 aPosition;
attribute vec3 aNormal;

varying vec3 vNormal;

void main() {
  vNormal = normalize((uModelViewMatrix * vec4(aNormal, 0.0)).xyz);
  gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
}
`;

const STAR_MESH_FRAGMENT = `
${FRAG_PRECISION}

uniform vec3 uColor;
uniform float uPulse;

varying vec3 vNormal;

void main() {
  vec3 N = normalize(vNormal);
  vec3 L1 = normalize(vec3(0.5, 0.75, 0.8));
  vec3 L2 = normalize(vec3(-0.6, 0.2, 0.5));
  vec3 V = vec3(0.0, 0.0, 1.0);

  float diff = max(dot(N, L1), 0.0) * 0.75 + max(dot(N, L2), 0.0) * 0.35;
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), 22.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.0);

  vec3 col = uColor * (0.78 + diff * 0.65)
    + vec3(1.0, 0.98, 0.9) * (spec * 0.95 + rim * 0.35) * uPulse;
  gl_FragColor = vec4(col, 1.0);
}
`;

/** 4. 树顶星十字星芒呼吸光晕（Billboard Quad，纯数学无纹理） */
const HALO_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uScale;

attribute vec2 aCorner;
varying vec2 vUv;

void main() {
  vUv = aCorner;
  vec4 center = uModelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  center.xy += aCorner * uScale;
  gl_Position = uProjectionMatrix * center;
}
`;

const HALO_FRAGMENT = `
${FRAG_PRECISION}

uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

varying vec2 vUv;

void main() {
  vec2 p = vUv;
  float d = length(p);
  if (d > 1.0) discard;

  float radial = exp(-d * d * 8.0) * 0.9 + pow(max(0.0, 1.0 - d), 3.0) * 0.42;

  // 主十字星芒 + 45 度微星芒
  float rayH = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 2.8);
  float rayV = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 2.8);

  vec2 rot = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  float rayD1 = exp(-abs(rot.y) * 32.0) * exp(-abs(rot.x) * 4.5) * 0.45;
  float rayD2 = exp(-abs(rot.x) * 32.0) * exp(-abs(rot.y) * 4.5) * 0.45;

  float shimmer = 0.88 + 0.12 * sin(uTime * 3.1);
  float glow = (radial + (rayH + rayV + rayD1 + rayD2) * 0.85) * shimmer;

  vec3 col = mix(uColor, vec3(1.0, 0.99, 0.95), clamp(exp(-d * d * 18.0) + (rayH + rayV) * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(glow * uOpacity, 0.0, 0.95));
}
`;

/** 5. Merry Christmas 漂浮微光星愿挂片（12 枚环绕星环） */
const CARD_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;

attribute vec2 aCorner;
varying vec2 vUv;

void main() {
  vUv = aCorner * 0.5 + 0.5;
  gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aCorner.x * 0.32, aCorner.y * 0.38, 0.0, 1.0);
}
`;

const CARD_FRAGMENT = `
${FRAG_PRECISION}

uniform vec3 uColor;
uniform float uOpacity;

varying vec2 vUv;

void main() {
  vec2 p = abs(vUv - vec2(0.5)) * 2.0;
  vec2 q = max(p - vec2(0.76, 0.8), vec2(0.0));
  float sd = length(q) - 0.16;
  if (sd > 0.05) discard;

  float body = smoothstep(0.05, -0.04, sd);
  float border = smoothstep(0.08, 0.0, abs(sd));
  float topDot = exp(-dot(vUv - vec2(0.5, 0.86), vUv - vec2(0.5, 0.86)) * 420.0);

  vec3 col = mix(uColor * 0.85, vec3(1.0, 0.99, 0.96), border * 0.6 + topDot);
  float alpha = (body * 0.42 + border * 0.4 + topDot * 0.8) * uOpacity;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

/** 5b. Merry Christmas 柔光文字底晕平面着色器（与星钻文字粒子叠合呈现高清字效） */
const TEXT_PLANE_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform vec2 uHalfSize;

attribute vec2 aCorner;
varying vec2 vUv;

void main() {
  // WebGL 纹理 V 轴向下对应 Canvas Y 轴向下，直接翻转 V 确保文字正立不倒置
  vUv = vec2(aCorner.x * 0.5 + 0.5, 0.5 - aCorner.y * 0.5);
  gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aCorner.x * uHalfSize.x, aCorner.y * uHalfSize.y, 0.0, 1.0);
}
`;

const TEXT_PLANE_FRAGMENT = `
${FRAG_PRECISION}

uniform sampler2D uTexture;
uniform float uOpacity;

varying vec2 vUv;

void main() {
  vec4 tex = texture2D(uTexture, vUv);
  float alpha = tex.a * uOpacity;
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(tex.rgb, alpha);
}
`;

/** 6. 飘雪着色器 */
const SNOW_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uTime;
uniform float uPixelRatio;
uniform float uMorph;

attribute vec3 aPosition;
attribute vec3 aMeta; // x: size, y: speed, z: seed

varying float vAlpha;

void main() {
  vec3 pos = aPosition;
  float heightSpan = 34.0;
  float yOffset = mod(pos.y - uTime * aMeta.y + 17.0, heightSpan) - 17.0;
  pos.y = yOffset;

  pos.x += sin(uTime * 0.55 + aMeta.z * 18.0 + yOffset * 0.15) * 0.85;
  pos.z += cos(uTime * 0.48 + aMeta.z * 15.0 + yOffset * 0.12) * 0.85;
  pos.xz *= mix(1.0, 1.35, uMorph);

  vec4 mvPosition = uModelViewMatrix * vec4(pos, 1.0);
  gl_Position = uProjectionMatrix * mvPosition;

  float edgeFade = smoothstep(-17.0, -12.0, yOffset) * (1.0 - smoothstep(12.0, 17.0, yOffset));
  vAlpha = edgeFade * mix(0.45, 0.30, uMorph) * (0.55 + 0.45 * sin(uTime * 1.8 + aMeta.z * 25.0));

  gl_PointSize = clamp(aMeta.x * uPixelRatio * (42.0 / max(1.0, -mvPosition.z)), 1.6, 20.0);
}
`;

const SNOW_FRAGMENT = `
${FRAG_PRECISION}

varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);
  if (d > 0.5) discard;

  float soft = pow(max(0.0, 1.0 - d * 2.0), 2.3);
  float center = exp(-d * d * 28.0);
  vec3 color = mix(vec3(0.72, 0.86, 1.0), vec3(0.96, 0.99, 1.0), center);
  gl_FragColor = vec4(color, (soft * 0.6 + center * 0.38) * vAlpha);
}
`;

/** 7. 深空远景星海 & 树顶环绕金尘 */
const SIMPLE_STAR_VERTEX = `
precision highp float;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uPixelRatio;
uniform float uPointSize;
uniform float uTime;

attribute vec3 aPosition;
attribute vec3 aColor;
attribute float aSeed;

varying vec3 vColor;
varying float vTwinkle;

void main() {
  vColor = aColor;
  vTwinkle = 0.65 + 0.35 * sin(uTime * 1.7 + aSeed * 31.4);
  vec4 mvPosition = uModelViewMatrix * vec4(aPosition, 1.0);
  gl_Position = uProjectionMatrix * mvPosition;
  gl_PointSize = clamp(uPointSize * uPixelRatio * (42.0 / max(1.0, -mvPosition.z)), 1.4, 14.0);
}
`;

const SIMPLE_STAR_FRAGMENT = `
${FRAG_PRECISION}

uniform float uOpacity;

varying vec3 vColor;
varying float vTwinkle;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);
  if (d > 0.5) discard;

  float soft = exp(-d * d * 20.0);
  gl_FragColor = vec4(vColor, soft * uOpacity * vTwinkle);
}
`;

module.exports = {
  MORPH_PARTICLE_VERTEX,
  MORPH_PARTICLE_FRAGMENT,
  ORNAMENT_VERTEX,
  ORNAMENT_FRAGMENT,
  STAR_MESH_VERTEX,
  STAR_MESH_FRAGMENT,
  HALO_VERTEX,
  HALO_FRAGMENT,
  CARD_VERTEX,
  CARD_FRAGMENT,
  TEXT_PLANE_VERTEX,
  TEXT_PLANE_FRAGMENT,
  SNOW_VERTEX,
  SNOW_FRAGMENT,
  SIMPLE_STAR_VERTEX,
  SIMPLE_STAR_FRAGMENT
};
