# 微信云开发恢复文档

这份文档用于说明如何从服务器上的快照恢复微信云开发数据。

当前服务器上的备份目录约定：

- 快照目录：`/root/wechat_backup/YYYY-MM-DD/`
- 压缩包：`/root/wechat_backup/YYYY-MM-DD.zip`
- 日志目录：`/root/wechat_backup/logs/`

单次快照包含：

- `collections/*.json`
- `files/**`
- `manifest.json`
- `media-references.json`
- `media-downloads.json`

## 先看结论

最重要的判断只有两个：

1. 你是恢复到`原来的同一个云环境`，还是恢复到`新的云环境`
2. 丢失的是`只有数据库`，还是`数据库和云存储文件都丢了`

恢复难度从低到高大致是：

1. 同环境，仅数据库丢失
2. 同环境，数据库和文件都丢失
3. 新环境，数据库和文件都要恢复

## 快照内容说明

### `collections/*.json`

保存业务集合原始 JSON：

- `users`
- `memos`
- `schedules`
- `operationRecords`
- `moments`
- `likes`
- `comments`

### `files/**`

保存从云存储下载回来的媒体文件：

- `files/avatars/**`
- `files/moments/**`

### `media-downloads.json`

这是恢复时最关键的映射文件之一，里面记录了：

- 原始 `fileId`
- 原始 `cloudPath`
- 本地备份文件路径
- 该文件被哪些集合、哪些字段引用

### `media-references.json`

记录数据库文档里所有 `cloud://...` 文件引用位置，便于校对和重建。

## 恢复前检查

在真正恢复前，先做这几件事：

1. 确认要恢复的日期快照
2. 确认目标云环境 ID
3. 确认当前线上数据是否需要先再备份一次
4. 确认是否要恢复媒体文件
5. 确认当前恢复是“同环境恢复”还是“新环境恢复”

建议先在服务器上看一下快照内容：

```bash
ls -la /root/wechat_backup
ls -la /root/wechat_backup/2026-03-19
```

## 场景 1：同环境，仅数据库丢失

这是最简单的场景。

适用条件：

- 当前云环境还是原来的环境
- 云存储文件还在
- 只是集合数据被误删或损坏

处理方式：

1. 进入快照目录，确认要恢复的日期
2. 打开微信云开发控制台
3. 找到对应集合
4. 将 `collections/*.json` 导回对应集合

建议恢复顺序：

1. `users`
2. `memos`
3. `schedules`
4. `operationRecords`
5. `moments`
6. `likes`
7. `comments`

说明：

- 因为媒体文件仍在原环境中，`cloud://...` 文件引用通常仍然有效
- 这种场景一般不需要动 `files/**`

## 场景 2：同环境，数据库和云存储文件都丢失

适用条件：

- 还是原来的云环境
- 数据库丢了
- 云存储文件也丢了

处理顺序建议：

1. 先恢复云存储文件
2. 再恢复数据库 JSON

### 为什么要先恢复文件

因为数据库里很多字段直接引用了 `cloud://...` 文件 ID：

- `users.avatarUrl`
- `moments.images`
- `moments.video`
- `moments.userInfo.avatarUrl`
- `likes.userInfo.avatarUrl`
- `comments.userInfo.avatarUrl`

如果你先导入数据库，但文件还没恢复，页面会先出现坏图、坏视频。

### 如何恢复文件

恢复时尽量上传到`和原来一致的 cloudPath`，例如：

- `avatars/1742212982148_xxx.jpg`
- `moments/<userId>/1751290057248_xxx.jpg`

`media-downloads.json` 里已经保存了：

- `cloudPath`
- `localPath`
- `fileId`

如果是在`同一个云环境`里恢复，并且上传回`同一个 cloudPath`，文件引用更容易保持一致。

### 然后恢复数据库

文件恢复完成后，再按“场景 1”的顺序导入 `collections/*.json`。

## 场景 3：恢复到新云环境

这是最复杂的场景。

适用条件：

- 原环境已经不可用
- 需要迁移到新建的微信云开发环境

这时候要特别注意：

- `cloud://old-env...` 这种文件引用里包含旧环境信息
- 就算你把文件重新上传到新环境，生成的文件 ID 也不是旧值

所以恢复顺序应该是：

1. 在新环境创建好集合和云存储基础目录
2. 上传 `files/**` 到新环境
3. 记录新环境下的新 `fileId`
4. 建立“旧 fileId -> 新 fileId”映射
5. 用这个映射批量替换 `collections/*.json` 中的旧文件引用
6. 再把替换后的 JSON 导入新环境

也就是说：

- 恢复到同环境，通常可以直接复用原引用
- 恢复到新环境，必须做一次文件引用重写

## 手工恢复时重点文件

恢复最需要看这几个文件：

- `manifest.json`
- `media-downloads.json`
- `media-references.json`

其中：

- `manifest.json` 用来确认这次快照是否完整
- `media-downloads.json` 用来确认文件与引用关系
- `media-references.json` 用来定位 JSON 里哪些字段需要替换

## 恢复后的验证清单

恢复完成后，建议至少检查：

1. 首页是否正常打开
2. 登录用户昵称头像是否正常
3. 备忘录是否能打开并显示
4. 日程是否能正常读取
5. 瞬间列表图片、视频是否正常显示
6. 点赞评论里的头像是否正常显示
7. AI 功能是否仍然正常

## 当前限制

当前项目已经有备份脚本，但还没有自动化恢复脚本，因此恢复仍以手工步骤为主。

换句话说：

- 备份已经自动化
- 恢复目前还是“有文档可执行”，但不是一键自动恢复

## 建议的下一步

如果后续你想把恢复能力继续做强，推荐按这个顺序增强：

1. 增加一个“同环境恢复”辅助脚本
2. 增加一个“新环境文件引用重写”脚本
3. 做一次完整恢复演练并把踩坑点写回文档
