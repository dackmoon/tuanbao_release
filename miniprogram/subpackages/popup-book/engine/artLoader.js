/**
 * 微信云开发云存储懒加载美术资源管理器
 * - 通过 wx.cloud.getTempFileURL 批量换取 HTTPS 临时链接并做会话级缓存
 * - 支持按书按需加载 WebGL 纹理，单张异常自动优雅降级不阻断阅读
 */

const { CLOUD_FILE_ID_PREFIX } = require('../config/cloudConfig');
const { ART_ASSETS } = require('../data/artManifest');

const tempUrlCache = new Map();

function getFileId(key) {
  const meta = ART_ASSETS[key];
  if (!meta) return '';
  return `${CLOUD_FILE_ID_PREFIX}/${meta.path}`;
}

function getAssetAspect(key, fallback = 1.0) {
  const meta = ART_ASSETS[key];
  return (meta && meta.aspect) || fallback;
}

/** 批量解析 cloud:// fileID 为临时 HTTPS URL */
async function resolveUrls(keys) {
  const result = {};
  const missingKeys = [];

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!key || !ART_ASSETS[key]) continue;
    if (tempUrlCache.has(key)) {
      result[key] = tempUrlCache.get(key);
    } else {
      missingKeys.push(key);
    }
  }

  if (missingKeys.length === 0 || !wx.cloud || typeof wx.cloud.getTempFileURL !== 'function') {
    return result;
  }

  // 微信 getTempFileURL 单次上限 50 个
  const BATCH_SIZE = 45;
  for (let start = 0; start < missingKeys.length; start += BATCH_SIZE) {
    const batchKeys = missingKeys.slice(start, start + BATCH_SIZE);
    const fileList = batchKeys.map((k) => getFileId(k));

    try {
      const res = await new Promise((resolve, reject) => {
        wx.cloud.getTempFileURL({
          fileList,
          success: resolve,
          fail: reject
        });
      });

      const list = (res && res.fileList) || [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const key = batchKeys[i];
        if (item && item.tempFileURL && item.status === 0) {
          tempUrlCache.set(key, item.tempFileURL);
          result[key] = item.tempFileURL;
        }
      }
    } catch (err) {
      console.warn('云存储换取绘本图片临时链接失败', err);
    }
  }

  return result;
}

/** 预加载书架所需的壁纸 + 6 本精装封面 */
async function loadShelfArtUrls(catalog) {
  const keys = ['room/wallpaper'];
  for (let i = 0; i < catalog.length; i++) {
    if (catalog[i].coverKey) keys.push(catalog[i].coverKey);
  }
  const urlMap = await resolveUrls(keys);
  return {
    wallpaperUrl: urlMap['room/wallpaper'] || '',
    coverUrls: urlMap,
    hasAnyCloudArt: Object.keys(urlMap).length > 0
  };
}

/** 加载单张网络图片为 WebGL Texture */
function loadImageTexture(canvas, gl, url) {
  return new Promise((resolve) => {
    if (!url || !canvas || typeof canvas.createImage !== 'function') {
      resolve(null);
      return;
    }

    const img = canvas.createImage();
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 10000);

    img.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.bindTexture(gl.TEXTURE_2D, null);
        resolve(tex);
      } catch (err) {
        console.warn('上传绘本 WebGL 纹理失败', url, err);
        resolve(null);
      }
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(null);
    };

    img.src = url;
  });
}

/** 按书懒加载并上传 WebGL 纹理（带进度回调与复用缓存） */
async function loadBookTextures(canvas, gl, keys, existingTextures, onProgress) {
  const uniqueKeys = Array.from(new Set(keys)).filter((k) => Boolean(k && ART_ASSETS[k]));
  const needKeys = uniqueKeys.filter((k) => !existingTextures.has(k));

  if (needKeys.length === 0) {
    if (onProgress) onProgress(100, '画页准备就绪');
    return { loadedCount: uniqueKeys.length, cloudReady: true };
  }

  if (onProgress) onProgress(12, '正在从云端书架取下水彩画页...');
  const urlMap = await resolveUrls(needKeys);

  let done = 0;
  let successCount = 0;
  const total = needKeys.length;
  const CONCURRENCY = 5;

  let cursor = 0;
  const worker = async () => {
    while (cursor < total) {
      const idx = cursor++;
      const key = needKeys[idx];
      const url = urlMap[key];
      if (url) {
        const tex = await loadImageTexture(canvas, gl, url);
        if (tex) {
          existingTextures.set(key, tex);
          successCount++;
        }
      }
      done++;
      if (onProgress) {
        const pct = Math.min(99, 15 + Math.round((done / total) * 84));
        onProgress(pct, `正在铺展立体纸雕 (${done}/${total})...`);
      }
    }
  };

  const workers = [];
  for (let i = 0; i < Math.min(CONCURRENCY, total); i++) {
    workers.push(worker());
  }
  await Promise.all(workers);

  if (onProgress) onProgress(100, '绘本已铺展就绪');
  return {
    loadedCount: successCount,
    cloudReady: Object.keys(urlMap).length > 0
  };
}

module.exports = {
  getAssetAspect,
  resolveUrls,
  loadShelfArtUrls,
  loadBookTextures
};
