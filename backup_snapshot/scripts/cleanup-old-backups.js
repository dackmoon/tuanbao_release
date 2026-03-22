const fs = require("fs/promises");
const path = require("path");

require("dotenv").config();

const backupRoot =
  process.env.BACKUP_ROOT || path.join(__dirname, "..", "backups");
const retentionDays = Number(process.env.RETENTION_DAYS || 7);

function isDateFolderName(name) {
  return /^\d{4}-\d{2}-\d{2}$/.test(name);
}

async function safeRemove(targetPath) {
  await fs.rm(targetPath, { recursive: true, force: true });
}

async function main() {
  if (!Number.isInteger(retentionDays) || retentionDays < 1) {
    throw new Error("RETENTION_DAYS 必须是大于等于 1 的整数");
  }

  const entries = await fs.readdir(backupRoot, { withFileTypes: true });
  const snapshotDates = entries
    .filter((entry) => entry.isDirectory() && isDateFolderName(entry.name))
    .map((entry) => entry.name)
    .sort();

  const keepDates = new Set(snapshotDates.slice(-retentionDays));
  const removed = [];

  for (const snapshotDate of snapshotDates) {
    if (keepDates.has(snapshotDate)) {
      continue;
    }

    const snapshotDir = path.join(backupRoot, snapshotDate);
    const snapshotZip = path.join(backupRoot, `${snapshotDate}.zip`);

    await safeRemove(snapshotDir);
    await safeRemove(snapshotZip);

    removed.push({
      snapshotDate,
      removedDir: snapshotDir,
      removedZip: snapshotZip,
    });
  }

  console.log(`保留最近 ${retentionDays} 天备份`);
  console.log(`当前保留日期: ${Array.from(keepDates).join(", ") || "无"}`);
  console.log(`本次清理数量: ${removed.length}`);

  if (removed.length > 0) {
    for (const item of removed) {
      console.log(`已清理: ${item.snapshotDate}`);
    }
  }
}

main().catch((error) => {
  console.error("清理旧备份失败:", error.message);
  process.exit(1);
});
