/**
 * 将 3D 立体绘本项目的吉卜力手绘插画离线预处理为适合微信云存储的高清 WebP 素材包：
 * 1. 所有封面、天空幕布、书房壁纸、远中景分层转换为高清 WebP（兼顾手机屏清晰度与秒开速度）
 * 2. 胡桃夹子白底 JPG 立牌执行四边 BFS 泛洪抠底 + 边缘柔化 + 紧凑裁切 → 透明 WebP
 * 3. 自动导出每张立牌与幕布的精确宽高比到小程序分包 data/artManifest.js
 *
 * 运行方式：
 *   node tools/popup-book/prepare-assets.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const SOURCE_PROJECT = path.resolve(REPO_ROOT, '../../3D项目/popup-book-3d');
const SOURCE_ART_DIR = path.join(SOURCE_PROJECT, 'public/art');
const OUT_CLOUD_DIR = path.join(__dirname, 'dist-cloud-art');
const OUT_MANIFEST_JS = path.join(REPO_ROOT, 'miniprogram/subpackages/popup-book/data/artManifest.js');

const requireFromPopup = createRequire(path.join(SOURCE_PROJECT, 'package.json'));
const sharp = requireFromPopup('sharp');

function isOuterWhite(r, g, b, threshold = 236) {
  const minC = Math.min(r, g, b);
  const maxC = Math.max(r, g, b);
  return minC >= threshold && maxC - minC <= 22;
}

/** 对白底 JPG 立牌执行四边泛洪扣底 + 边缘抗锯齿 + 紧凑裁切 */
async function cutoutWhiteBgToWebp(srcPath, outPath, maxDim = 540, quality = 86) {
  const { data, info } = await sharp(srcPath)
    .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const n = w * h;
  const out = Buffer.from(data);

  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isOuterWhite(out[p], out[p + 1], out[p + 2], 234)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) trySeed(x - 1, y);
    if (x < w - 1) trySeed(x + 1, y);
    if (y > 0) trySeed(x, y - 1);
    if (y < h - 1) trySeed(x, y + 1);
  }

  for (let i = 0; i < n; i++) {
    if (visited[i]) {
      out[i * 4 + 3] = 0;
    }
  }

  // 消除外缘 1px JPG 白灰边
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
        const p = idx * 4;
        const minC = Math.min(out[p], out[p + 1], out[p + 2]);
        const maxC = Math.max(out[p], out[p + 1], out[p + 2]);
        if (minC > 222 && maxC - minC < 20) {
          out[p + 3] = Math.round(out[p + 3] * 0.2);
        }
      }
    }
  }

  // 紧凑裁切，确保立牌底边贴合书页
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const pad = 4;
  const left = maxX >= minX ? Math.max(0, minX - pad) : 0;
  const top = maxY >= minY ? Math.max(0, minY - pad) : 0;
  const width = maxX >= minX ? Math.min(w, maxX + pad + 1) - left : w;
  const height = maxY >= minY ? Math.min(h, maxY + pad + 1) - top : h;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width, height })
    .webp({ quality, alphaQuality: 96, effort: 5 })
    .toFile(outPath);

  return { width, height, aspect: Number((width / height).toFixed(4)) };
}

/** 常规缩放并转高清 WebP */
async function convertToWebp(srcPath, outPath, maxWidth, maxHeight, quality = 84) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const info = await sharp(srcPath)
    .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true })
    .webp({ quality, alphaQuality: 96, effort: 5 })
    .toFile(outPath);
  return { width: info.width, height: info.height, aspect: Number((info.width / info.height).toFixed(4)) };
}

async function main() {
  if (!fs.existsSync(SOURCE_ART_DIR)) {
    throw new Error(`未找到源绘本美术目录: ${SOURCE_ART_DIR}`);
  }

  const srcManifest = JSON.parse(fs.readFileSync(path.join(SOURCE_ART_DIR, 'manifest.json'), 'utf8'));
  fs.rmSync(OUT_CLOUD_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_CLOUD_DIR, { recursive: true });

  const assets = {};
  let totalBytes = 0;
  let fileCount = 0;

  const processEntry = async (key, relSrc, handler) => {
    const cleanRel = relSrc.replace(/^\/art\//, '');
    const srcFull = path.join(SOURCE_ART_DIR, cleanRel);
    const outRel = cleanRel.replace(/\.(jpg|jpeg|png|webp)$/i, '.webp');
    const outFull = path.join(OUT_CLOUD_DIR, outRel);

    const meta = await handler(srcFull, outFull);
    const size = fs.statSync(outFull).size;
    totalBytes += size;
    fileCount++;
    assets[key] = {
      path: outRel,
      aspect: meta.aspect,
      w: meta.width,
      h: meta.height
    };
  };

  // 1. 书房壁纸
  if (srcManifest.room && srcManifest.room.wallpaper) {
    await processEntry('room/wallpaper', srcManifest.room.wallpaper, (s, o) =>
      convertToWebp(s, o, 960, 720, 82)
    );
  }

  // 2. 6 本精装封面
  for (const [id, rel] of Object.entries(srcManifest.covers || {})) {
    await processEntry(`covers/${id}`, rel, (s, o) => convertToWebp(s, o, 480, 640, 84));
  }

  // 3. 10 张双书天空幕布
  for (const [id, rel] of Object.entries(srcManifest.backdrops || {})) {
    await processEntry(`backdrops/${id}`, rel, (s, o) => convertToWebp(s, o, 960, 720, 84));
  }

  // 4. 21 张立牌（webp 已有透明通道直接优化尺寸，jpg 白底执行泛洪扣底）
  for (const [id, rel] of Object.entries(srcManifest.standees || {})) {
    const isJpg = /\.(jpg|jpeg)$/i.test(rel);
    await processEntry(`standees/${id}`, rel, (s, o) =>
      isJpg ? cutoutWhiteBgToWebp(s, o, 540, 86) : convertToWebp(s, o, 540, 540, 86)
    );
  }

  // 5. 8 张小狐狸远中景分层
  for (const [id, rel] of Object.entries(srcManifest.scenery || {})) {
    await processEntry(`scenery/${id}`, rel, (s, o) => convertToWebp(s, o, 720, 480, 84));
  }

  // 6. 前景花草装饰
  for (const [id, rel] of Object.entries(srcManifest.decor || {})) {
    await processEntry(`decor/${id}`, rel, (s, o) => convertToWebp(s, o, 320, 320, 84));
  }

  fs.mkdirSync(path.dirname(OUT_MANIFEST_JS), { recursive: true });
  const jsOut = `/**
 * 自动生成的立体绘本云存储美术清单（由 tools/popup-book/prepare-assets.mjs 生成）
 * 共 ${fileCount} 张高清 WebP，总计 ${(totalBytes / 1024 / 1024).toFixed(2)} MB
 */

const CLOUD_ROOT_PATH = 'popup-book/art';

const ART_ASSETS = ${JSON.stringify(assets, null, 2)};

module.exports = {
  CLOUD_ROOT_PATH,
  ART_ASSETS
};
`;
  fs.writeFileSync(OUT_MANIFEST_JS, jsOut, 'utf8');

  console.log(`处理完成：${fileCount} 张高清 WebP，总体积 ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`云存储待上传目录：${OUT_CLOUD_DIR}`);
  console.log(`已同步清单至：${OUT_MANIFEST_JS}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
