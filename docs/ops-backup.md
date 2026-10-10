# 灾备方案（微信云开发 → 自建服务器）

> 本文档记录小程序云开发数据的异地灾备方案。灾备脚本本身的用法见 [../backup_snapshot/README.md](../backup_snapshot/README.md)（安装、命令），恢复流程见 [../backup_snapshot/RESTORE.md](../backup_snapshot/RESTORE.md)。本文档偏重整体方案与服务器落地情况。

## 目标

当前已经落地的是“微信云开发主写 + 云服务器定时灾备”方案，目的不是替换微信云，而是在微信云数据异常、误删或欠费风险场景下保留一份可恢复的服务器副本。

## 灾备脚本位置

本仓库中的灾备脚本目录：

- `backup_snapshot/`

核心命令：

- `npm run debug:list-envs`
- `npm run backup:collections`
- `npm run backup:media`
- `npm run backup:compress`
- `npm run backup:all`

## 服务器落地情况

当前灾备脚本已经部署到一台 Linux 云服务器，采用“脚本目录 + 备份目录”分离的方式运行：

- 脚本目录：`/root/backup_snapshot`
- 备份输出目录：`/root/wechat_backup`

已验证成功的一键完整备份流程会输出：

- `/root/wechat_backup/YYYY-MM-DD/collections/*.json`
- `/root/wechat_backup/YYYY-MM-DD/files/**`
- `/root/wechat_backup/YYYY-MM-DD/manifest.json`
- `/root/wechat_backup/YYYY-MM-DD/media-references.json`
- `/root/wechat_backup/YYYY-MM-DD/media-downloads.json`
- `/root/wechat_backup/YYYY-MM-DD.zip`

## 已完成的备份能力

- 导出 7 个业务集合为原始 JSON
- 扫描数据库中的 `cloud://` 文件引用
- 下载头像、图片、视频到服务器磁盘
- 生成快照清单和下载映射
- 生成 zip 压缩归档
- 自动只保留最近 `7` 天备份

## 自动执行

服务器已配置每日自动备份。

- 每天凌晨 `03:15` 自动执行
- 日志目录：`/root/wechat_backup/logs/`
- 每天会生成一个按日期命名的日志文件

## 维护提醒

- 周期性检查服务器上的备份目录、压缩包和日志文件
- 修改数据结构或新增集合后，记得同步更新 `backup_snapshot` 脚本
