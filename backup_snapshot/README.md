# 微信云开发快照灾备脚本

这个目录用于把微信云开发中的集合导出成按日期归档的 JSON 快照。

当前阶段已支持：

- 一键执行完整快照
- 备份集合 JSON
- 生成 `manifest.json`
- 生成媒体引用索引 `media-references.json`
- 下载云存储文件到快照目录
- 生成 zip 压缩归档
- 自动清理旧备份
- 手工恢复文档

后续再继续补：

- 定时任务

## 目录结构

```text
backup_snapshot/
  scripts/
    backup-all.js
    cleanup-old-backups.js
    compress-snapshot.js
    export-collections.js
    download-media.js
  backups/
    2026-03-15/
      collections/
        users.json
        memos.json
        ...
      files/
        avatars/
        moments/
      manifest.json
      media-references.json
      media-downloads.json
    2026-03-15.zip
```

## 环境变量

复制 `.env.example` 为 `.env`，至少填写：

- `TCB_ENV_ID`
- `TENCENTCLOUD_SECRETID`
- `TENCENTCLOUD_SECRETKEY`

## 初始化

```powershell
cd D:\团宝上线版\backup_snapshot
npm install
Copy-Item .env.example .env
```

## 手动执行

```powershell
npm run backup:all
```

等价于：

```powershell
npm run backup:collections
npm run backup:media
npm run backup:compress
npm run backup:cleanup
```

执行成功后会生成：

- `backups/YYYY-MM-DD/collections/*.json`
- `backups/YYYY-MM-DD/manifest.json`
- `backups/YYYY-MM-DD/media-references.json`
- `backups/YYYY-MM-DD/files/**`
- `backups/YYYY-MM-DD/media-downloads.json`
- `backups/YYYY-MM-DD.zip`

## 默认导出集合

- `users`
- `memos`
- `schedules`
- `operationRecords`
- `moments`
- `likes`
- `comments`

## 说明

- 当前脚本会用分页方式读取集合，避免一次性读取过多数据。
- `manifest.json` 会记录集合文档数、导出文件、开始结束时间和失败项。
- `media-references.json` 会提前把 `cloud://` 文件引用扫描出来，便于下一步下载头像、图片和视频。
- `backup:media` 会读取最新一天的快照目录，也可以通过环境变量 `SNAPSHOT_DATE=YYYY-MM-DD` 指定某一天快照进行下载。
- `backup:compress` 会把最新一天的快照目录压缩成同名 zip，也可以通过环境变量 `SNAPSHOT_DATE=YYYY-MM-DD` 指定某一天。
- `backup:cleanup` 会按 `RETENTION_DAYS` 只保留最近几天的快照目录和 zip，默认保留 `7` 天。
- `backup:all` 会先导出集合，再下载当前快照引用的媒体文件，最后生成 zip，适合作为以后服务器定时任务的统一入口。
- 恢复步骤见 `backup_snapshot/RESTORE.md`，当前恢复以手工执行为主。
