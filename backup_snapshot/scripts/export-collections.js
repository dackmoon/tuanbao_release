const fs = require("fs/promises");
const path = require("path");

const cloudbase = require("@cloudbase/node-sdk");
require("dotenv").config();

const DEFAULT_COLLECTIONS = [
  "users",
  "memos",
  "schedules",
  "operationRecords",
  "moments",
  "likes",
  "comments",
];

const envId = process.env.TCB_ENV_ID;
const secretId = process.env.TENCENTCLOUD_SECRETID;
const secretKey = process.env.TENCENTCLOUD_SECRETKEY;
const pageSize = Math.min(Number(process.env.PAGE_SIZE || 500), 1000);
const backupRoot =
  process.env.BACKUP_ROOT || path.join(__dirname, "..", "backups");

if (!envId || !secretId || !secretKey) {
  console.error(
    "缺少必要环境变量，请配置 TCB_ENV_ID、TENCENTCLOUD_SECRETID、TENCENTCLOUD_SECRETKEY",
  );
  process.exit(1);
}

const collections = (process.env.COLLECTIONS || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

const targetCollections = collections.length > 0 ? collections : DEFAULT_COLLECTIONS;

const app = cloudbase.init({
  env: envId,
  secretId,
  secretKey,
});

const db = app.database();

function formatDateFolder(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeValue(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => normalizeValue(item));
  }

  if (value && typeof value === "object") {
    const result = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      result[key] = normalizeValue(nestedValue);
    }
    return result;
  }

  return value;
}

function isCloudFileReference(value) {
  return typeof value === "string" && value.startsWith("cloud://");
}

function walkForCloudRefs(value, currentPath, output) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      walkForCloudRefs(item, `${currentPath}[${index}]`, output);
    });
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, nestedValue] of Object.entries(value)) {
      const nextPath = currentPath ? `${currentPath}.${key}` : key;
      walkForCloudRefs(nestedValue, nextPath, output);
    }
    return;
  }

  if (isCloudFileReference(value)) {
    output.push({
      fieldPath: currentPath,
      fileId: value,
    });
  }
}

async function ensureDirectory(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function writeJson(filePath, data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

async function fetchCollectionCount(collectionName) {
  const result = await db.collection(collectionName).count();
  return result.total || 0;
}

async function fetchCollectionDocuments(collectionName) {
  const total = await fetchCollectionCount(collectionName);
  const pages = Math.ceil(total / pageSize);
  const documents = [];

  for (let page = 0; page < pages; page += 1) {
    const skip = page * pageSize;
    const response = await db
      .collection(collectionName)
      .skip(skip)
      .limit(pageSize)
      .get();

    const data = response.data || [];
    documents.push(...data.map((item) => normalizeValue(item)));
  }

  return { total, documents };
}

function collectMediaReferences(collectionName, documents) {
  const references = [];

  for (const document of documents) {
    const fileRefs = [];
    walkForCloudRefs(document, "", fileRefs);

    if (fileRefs.length > 0) {
      references.push({
        collection: collectionName,
        documentId: document._id || null,
        references: fileRefs,
      });
    }
  }

  return references;
}

async function main() {
  const startedAt = new Date();
  const snapshotFolder = formatDateFolder(startedAt);
  const snapshotRoot = path.join(backupRoot, snapshotFolder);
  const collectionsDir = path.join(snapshotRoot, "collections");

  await ensureDirectory(collectionsDir);

  const manifest = {
    envId,
    snapshotDate: snapshotFolder,
    startedAt: startedAt.toISOString(),
    finishedAt: null,
    collections: [],
    failures: [],
    totals: {
      collectionCount: 0,
      documentCount: 0,
      mediaReferenceCount: 0,
    },
  };

  const mediaReferences = [];

  for (const collectionName of targetCollections) {
    try {
      console.log(`开始导出集合: ${collectionName}`);
      const { total, documents } = await fetchCollectionDocuments(collectionName);
      const filePath = path.join(collectionsDir, `${collectionName}.json`);
      await writeJson(filePath, documents);

      const refs = collectMediaReferences(collectionName, documents);
      mediaReferences.push(...refs);

      manifest.collections.push({
        name: collectionName,
        file: `collections/${collectionName}.json`,
        documentCount: total,
        mediaReferenceDocuments: refs.length,
      });
      manifest.totals.documentCount += total;
      console.log(`导出完成: ${collectionName} (${total} 条)`);
    } catch (error) {
      console.error(`导出失败: ${collectionName}`, error.message);
      manifest.failures.push({
        collection: collectionName,
        message: error.message,
      });
    }
  }

  manifest.finishedAt = new Date().toISOString();
  manifest.totals.collectionCount = manifest.collections.length;
  manifest.totals.mediaReferenceCount = mediaReferences.reduce(
    (sum, item) => sum + item.references.length,
    0,
  );

  await writeJson(path.join(snapshotRoot, "manifest.json"), manifest);
  await writeJson(
    path.join(snapshotRoot, "media-references.json"),
    mediaReferences,
  );

  console.log("快照导出完成");
  console.log(`输出目录: ${snapshotRoot}`);
}

main().catch((error) => {
  console.error("执行失败:", error);
  process.exit(1);
});
