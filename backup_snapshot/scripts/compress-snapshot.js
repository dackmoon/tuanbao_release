const fs = require("fs/promises");
const path = require("path");

const archiver = require("archiver");
require("dotenv").config();

const backupRoot =
  process.env.BACKUP_ROOT || path.join(__dirname, "..", "backups");
const snapshotDate = process.env.SNAPSHOT_DATE || "";

function isDateFolderName(name) {
  return /^\d{4}-\d{2}-\d{2}$/.test(name);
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
    throw new Error("未找到任何快照目录，请先执行备份");
  }

  return path.join(backupRoot, folders[folders.length - 1]);
}

async function createZipArchive(sourceDir, zipFilePath) {
  await fs.rm(zipFilePath, { force: true });

  return new Promise((resolve, reject) => {
    const output = require("fs").createWriteStream(zipFilePath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", () => {
      resolve(archive.pointer());
    });

    output.on("error", reject);
    archive.on("error", reject);

    archive.pipe(output);
    archive.directory(sourceDir, path.basename(sourceDir));
    archive.finalize();
  });
}

async function main() {
  const snapshotRoot = await resolveSnapshotRoot();
  const snapshotFolderName = path.basename(snapshotRoot);
  const zipFilePath = path.join(backupRoot, `${snapshotFolderName}.zip`);
  const manifestPath = path.join(snapshotRoot, "manifest.json");
  const manifest = await readJson(manifestPath);

  console.log(`开始压缩快照: ${snapshotFolderName}`);
  const bytes = await createZipArchive(snapshotRoot, zipFilePath);

  manifest.archive = {
    compressedAt: new Date().toISOString(),
    file: `${snapshotFolderName}.zip`,
    sizeBytes: bytes,
  };

  await writeJson(manifestPath, manifest);

  console.log(`压缩完成: ${zipFilePath}`);
  console.log(`压缩包大小: ${bytes} bytes`);
}

main().catch((error) => {
  console.error("压缩失败:", error);
  process.exit(1);
});
