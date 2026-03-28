# 团宝儿的家园

这是一个基于微信小程序 + 微信云开发实现的家庭记录类项目，核心围绕宝宝成长过程中的日程、瞬间、备忘录和基础资料管理展开。

## 项目概览

- 小程序名称：`团宝儿的家园`
- 小程序 AppID：`wxcd240befbe03c7b8`
- 当前云环境 ID：`cloud1-0gpdzlered1eb63e`
- 主要能力：登录、日程管理、成长瞬间、备忘录、用户资料、首页 AI 对话

## 主要功能模块

- `首页`
  - 快捷入口
  - 未来 7 天日程聚合
  - AI 对话入口
- `日程`
  - 新增、编辑、删除日程
  - 重复日程
  - 操作记录管理
- `瞬间`
  - 图文/视频动态
  - 点赞、评论
  - 动态详情与编辑
- `备忘录`
  - 列表、搜索
  - 新增、编辑、批量删除
- `更多`
  - 用户资料编辑
  - 头像上传
  - 退出登录

## 目录结构

```text
.
├─ miniprogram/          小程序前端
├─ cloudfunctions/       微信云函数
├─ backup_snapshot/      微信云开发灾备脚本
└─ project.config.json   小程序工程配置
```

### 小程序端

- `miniprogram/app.js`
  - 初始化 `wx.cloud`
  - 恢复本地登录态
- `miniprogram/app.json`
  - 页面注册
  - `tabBar` 配置

当前 `tabBar` 页面：

- `pages/index/index`
- `pages/schedule/schedule`
- `pages/record/record`
- `pages/more/more`

非 `tabBar` 业务页面：

- `pages/memo/memo`
- `pages/memo/edit/edit`
- `pages/login/login`
- `pages/record/detail/detail`
- `pages/record/edit/edit`

### 云函数

当前业务主用云函数大致分为 5 组：

- 用户：`getUserInfo`、`saveUserInfo`
- 日程：`getSchedules`、`addSchedule`、`updateSchedule`、`deleteSchedule`
- 操作记录：`createOperationRecord`、`getAllOperationRecords`、`deleteOperationRecord`、`deleteAllOperationRecords`、`deleteAllSchedules`
- 备忘录：`getMemos`、`addMemo`、`updateMemo`、`deleteMemos`、`searchMemos`
- 互动：`addLike`、`removeLike`、`addComment`、`deleteComment`、`getLikes`、`getComments`、`getMomentsInteractions`

此外还有：

- AI：`chatWithAI`
- 一些微信云开发模板残留和调试函数

### AI 配置说明

首页 AI 对话依赖云函数 `cloudfunctions/chatWithAI`，当前代码已经改成只从环境变量读取通义千问 Key：

- 环境变量名：`DASHSCOPE_API_KEY`
- 读取位置：`cloudfunctions/chatWithAI/index.js`

也就是说，以后如果你要更换 AI Key，不需要改代码里的字符串，只需要更新云函数运行环境中的 `DASHSCOPE_API_KEY`。

#### 在哪里配置

推荐在微信开发者工具或云开发控制台里为 `chatWithAI` 云函数配置环境变量，不要把真实 Key 写进仓库文件。

可用方式：

1. 微信开发者工具
   - 打开项目
   - 进入云开发
   - 找到云函数 `chatWithAI`
   - 打开云函数配置
   - 添加环境变量 `DASHSCOPE_API_KEY`
   - 填入你的真实 API Key
   - 重新上传并部署该云函数

2. 云开发控制台
   - 进入对应云环境
   - 找到云函数 `chatWithAI`
   - 打开函数配置或环境变量配置
   - 新增 `DASHSCOPE_API_KEY`
   - 保存后重新部署或发布

#### 不建议的做法

- 不要把真实 Key 直接写到 `cloudfunctions/chatWithAI/index.js`
- 不要把真实 Key 提交到 GitHub
- 不要把真实 Key 放进仓库里的 `config.json`、`README.md` 或 `.env.example`

## 主要数据集合

- `users`
- `memos`
- `schedules`
- `operationRecords`
- `moments`
- `likes`
- `comments`

其中：

- `users` 保存用户资料
- `memos` 保存备忘录
- `schedules` 和 `operationRecords` 保存日程与日程批量操作记录
- `moments`、`likes`、`comments` 保存成长瞬间、点赞和评论

## 当前技术现状

- 主数据源仍然是微信云开发数据库和云存储
- 小程序前端和云函数继续直接读写微信云开发
- 自建云服务器当前承担的是异地灾备角色，不参与小程序线上读写

## 灾备方案记录

### 目标

当前已经落地的是“微信云开发主写 + 云服务器定时灾备”方案，目的不是替换微信云，而是在微信云数据异常、误删或欠费风险场景下保留一份可恢复的服务器副本。

### 灾备脚本位置

本仓库中的灾备脚本目录：

- `backup_snapshot/`

核心命令：

- `npm run debug:list-envs`
- `npm run backup:collections`
- `npm run backup:media`
- `npm run backup:compress`
- `npm run backup:all`

### 服务器落地情况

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

### 已完成的备份能力

- 导出 7 个业务集合为原始 JSON
- 扫描数据库中的 `cloud://` 文件引用
- 下载头像、图片、视频到服务器磁盘
- 生成快照清单和下载映射
- 生成 zip 压缩归档
- 自动只保留最近 `7` 天备份
- 已补充恢复说明文档：`backup_snapshot/RESTORE.md`

### 自动执行

服务器已配置每日自动备份。

说明：

- 每天凌晨 `03:15` 自动执行
- 日志目录：`/root/wechat_backup/logs/`
- 每天会生成一个按日期命名的日志文件

## 维护建议

- 日常开发仍以微信云开发为主，不要把灾备脚本误当成业务接口
- 修改数据结构或新增集合后，记得同步更新 `backup_snapshot` 脚本
- 周期性检查服务器上的备份目录、压缩包和日志文件
- 后续如果要做成长分析，可以在服务器上基于这些快照再导入到分析型数据库
- 修改 AI Key 时，只更新云函数环境变量 `DASHSCOPE_API_KEY`，不要直接改源码

## 后续待做
- 成长数据页面
- 语音录入功能
- 优化瞬间页面性能（图片懒加载、分页）
- 完善AI对话体验（加载状态、错误处理）
