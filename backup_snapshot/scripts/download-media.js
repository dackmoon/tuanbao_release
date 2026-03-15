const fs = require("fs/promises");
const path = require("path");

const cloudbase = require("@cloudbase/node-sdk");
require("dotenv").config();

const envId = process.env.TCB_ENV_ID;
const secretId = process.env.TENCENTCLOUD_SECRETID;
const secretKey = process.env.TENCENTCLOUD_SECRETKEY;
const backupRoot =
  process.env.BACKUP_ROOT || path.join(__dirname, "..", "backups");
const snapshotDate = process.env.SNAPSHOT_DATE || "";

if (!envId || !secretId || !secretKey) {
  console.error(
    "缺少必要环境变量，请配置 TCB_ENV_ID、TENCENTCLOUD_SECRETID、TENCENTCLOUD_SECRETKEY",
  );
  process.exit(1);
}

const app = cloudbase.init({
  env: envId,
  secretId,
  secretKey,
});

function isDateFolderName(name) {
  return /^\d{4}-\d{2}-\d{2}$/.test(name);
}

async function ensureDirectory(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function readJson(filePath) {
  const content = await fs.readFile(filePath, "utf8");
  return JSON.parse(content);
}

async function writeJson(filePath, data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

async function resolveSnapshotRoot() {
  if (snapshotDate) {
    return path.join(backupRoot, snapshotDate);
  }

  const entries = await fs.readdir(backupRoot, { withFileTypes: true });
  const folders = entries
    .filter((entry) => entry.isDirectory() && isDateFolderName(entry.name))
    .map((entry) => entry.name)
    .sort();

  if (folders.length === 0) {
    throw new Error("未找到任何快照目录，请先执行集合导出");
  }

  return path.join(backupRoot, folders[folders.length - 1]);
}

function extractCloudPath(fileId) {
  const prefix = `cloud://${envId}.`;
  if (fileId.startsWith(prefix)) {
    const withoutPrefix = fileId.slice(prefix.length);
    const firstSlashIndex = withoutPrefix.indexOf("/");
    if (firstSlashIndex >= 0) {
      return withoutPrefix.slice(firstSlashIndex + 1);
    }
  }

  const slashIndex = fileId.indexOf("/", "cloud://".length);
  if (slashIndex >= 0) {
    return fileId.slice(slashIndex + 1);
  }

  return fileId.replace(/^cloud:\/\//, "").replace(/[^\w.-/]/g, "_");
}

function normalizePathForWindows(relativePath) {
  return relativePath.split("/").join(path.sep);
}

function buildUniqueDownloads(mediaReferences) {
  const map = new Map();

  for (const item of mediaReferences) {
    for (const ref of item.references || []) {
      if (!map.has(ref.fileId)) {
        map.set(ref.fileId, {
          fileId: ref.fileId,
          cloudPath: extractCloudPath(ref.fileId),
          usedBy: [],
        });
      }

      map.get(ref.fileId).usedBy.push({
        collection: item.collection,
        documentId: item.documentId,
        fieldPath: ref.fieldPath,
      });
    }
  }

  return Array.from(map.values());
}

async function main() {
  const snapshotRoot = await resolveSnapshotRoot();
  const mediaReferencesPath = path.join(snapshotRoot, "media-references.json");
  const manifestPath = path.join(snapshotRoot, "manifest.json");
  const filesRoot = path.join(snapshotRoot, "files");
  const mediaManifestPath = path.join(snapshotRoot, "media-downloads.json");

  const mediaReferences = await readJson(mediaReferencesPath);
  const manifest = await readJson(manifestPath);
  const uniqueDownloads = buildUniqueDownloads(mediaReferences);
  const downloadResults = [];

  await ensureDirectory(filesRoot);

  console.log(`开始下载媒体文件，共 ${uniqueDownloads.length} 个唯一文件引用`);

  for (const item of uniqueDownloads) {
    const relativeCloudPath = item.cloudPath;
    const localRelativePath = normalizePathForWindows(relativeCloudPath);
    const localFilePath = path.join(filesRoot, localRelativePath);
    const localDir = path.dirname(localFilePath);

    try {
      await ensureDirectory(localDir);
      const response = await app.downloadFile({
        fileID: item.fileId,
      });

      await fs.writeFile(localFilePath, response.fileContent);

      downloadResults.push({
        fileId: item.fileId,
        cloudPath: relativeCloudPath,
        localPath: path.relative(snapshotRoot, localFilePath).split(path.sep).join("/"),
        status: "downloaded",
        usedBy: item.usedBy,
      });
      console.log(`下载完成: ${relativeCloudPath}`);
    } catch (error) {
      downloadResults.push({
        fileId: item.fileId,
        cloudPath: relativeCloudPath,
        localPath: null,
        status: "failed",
        error: error.message,
        usedBy: item.usedBy,
      });
      console.error(`下载失败: ${relativeCloudPath}`, error.message);
    }
  }

  manifest.mediaDownload = {
    downloadedAt: new Date().toISOString(),
    uniqueFileCount: uniqueDownloads.length,
    successCount: downloadResults.filter((item) => item.status === "downloaded").length,
    failureCount: downloadResults.filter((item) => item.status === "failed").length,
    manifestFile: "media-downloads.json",
    filesRoot: "files",
  };

  await writeJson(mediaManifestPath, downloadResults);
  await writeJson(manifestPath, manifest);

  console.log("媒体文件下载完成");
  console.log(`输出目录: ${filesRoot}`);
}

main().catch((error) => {
  console.error("执行失败:", error);
  process.exit(1);
});
