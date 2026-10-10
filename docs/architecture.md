# 项目架构

> 更新时间：2026-10-02
> 本文档描述项目的目录结构、页面清单、云函数分组和数据集合。

## 顶层目录结构

```text
.
├─ miniprogram/          小程序前端
├─ cloudfunctions/       微信云函数
├─ backup_snapshot/      微信云开发灾备脚本（含独立文档）
├─ tools/                图标构建管线（SVG → PNG，含独立说明）
├─ docs/                 项目文档（本目录）
└─ project.config.json   小程序工程配置
```

## 小程序端

- `miniprogram/app.js`
  - 初始化 `wx.cloud`
  - 恢复本地登录态
- `miniprogram/app.json`
  - 页面注册
  - `tabBar` 配置
- `miniprogram/app.wxss`
  - design tokens（色彩 / 字号 / 圆角 / 间距），页面样式只引用变量，规则见 [design-system.md](design-system.md)

当前 `tabBar` 页面：

- `pages/index/index` —— 主页（轮播图、快捷入口、近期行程、AI 对话）
- `pages/schedule/schedule` —— 日程
- `pages/record/record` —— 瞬间
- `pages/more/more` —— 更多

非 `tabBar` 业务页面：

- `pages/memo/memo` —— 备忘录列表
- `pages/memo/edit/edit` —— 备忘录编辑
- `pages/login/login` —— 登录
- `pages/record/detail/detail` —— 动态详情
- `pages/record/edit/edit` —— 动态编辑

模板残留页面（未使用，待清理）：

- `pages/logs/logs` —— 云开发模板遗留，无任何跳转入口

## 云函数

当前业务主用云函数大致分为 6 组：

- 用户：`getUserInfo`、`saveUserInfo`
- 日程：`getSchedules`、`addSchedule`、`updateSchedule`、`deleteSchedule`
- 操作记录：`createOperationRecord`、`getAllOperationRecords`、`deleteOperationRecord`、`deleteAllOperationRecords`、`deleteAllSchedules`
- 备忘录：`getMemos`、`addMemo`、`updateMemo`、`deleteMemos`、`searchMemos`
- 互动：`addLike`、`removeLike`、`addComment`、`deleteComment`、`getLikes`、`getComments`、`getMomentsInteractions`
- AI：`chatWithAI`（接入配置见 [ai-config.md](ai-config.md)）

模板残留（未使用，待清理）：

- `quickstartFunctions/` 及其子目录 —— 云开发 quickstart 模板遗留
- `checkDatabase`、`initCollections` 等调试函数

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
- 自建云服务器当前承担的是异地灾备角色，不参与小程序线上读写（详见 [ops-backup.md](ops-backup.md)）

## 已知待清理项

以下内容属于历史遗留，会占用主包体积或干扰维护，清理计划见 [plan/TODO.md](plan/TODO.md)：

- `pages/logs/` 模板死页面
- `quickstartFunctions/` 模板残留云函数
- `miniprogram/images/icons/` 中 17 个未引用的模板图标（仅 `search.png` 在用）
- `assert/icon/` 中 5 个 0 引用图标：`baby.png`、`family.png`、`parent.png`、`parent_avatar.png`、`ai.png`
- `assert/icon/` 中 `default-avatar.png` 与 `logo.png` 内容相同（约 488KB × 2），待去重压缩

> 已解决（2026-10-02）：`like.png` 与 `liked.png` 内容相同的问题随图标体系重建消失，两者现为 outline / filled 两个不同图形。
