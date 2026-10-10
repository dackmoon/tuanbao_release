# TODO

> 本项目唯一的任务清单。
> **已合并来源**：根目录 `todo.md`（已删除）、原 README「后续待做」、`assert/icon/README.md` 缺失图标清单。
> **维护约定**：新任务直接加到这里，不要另开清单文件。

## P0 · 线上缺陷（用户可见）

- [x] ~~首页轮播图 3 张 + AI 助手头像为死链~~——**2026-10-01 实测修正：并非缺陷，已作废**。实测 3 张 banner（173478B / 153932B / 58438B）与 AI 头像均返回 `HTTP 200 image/*`，`?sign=` 加不加都一样：该云存储桶为**公有读**，签名过期不影响访问。此前“死链”结论只看了 `t=1742004122` 时间戳（2025-03）而未实测，属误判。**真实隐患已降级记入 P2**
- [x] ~~**动态详情页的评论删除按钮破图**~~——**已修（2026-10-01）**：`detail.wxml` 改用日程页已有的 `✕` 字形（`<text class="delete-icon">`），去掉对不存在的 `delete.png` 的引用
- [x] ~~**点赞状态无视觉反馈**~~——**已修（2026-10-01，2026-10-02 升级）**：先由 `like.png` 轮廓填充出实心图，随后图标体系整体重建时替换为 Tabler 的 `thumb-up` outline / filled 配对，点赞态文字与图标同步改用品牌色
- [x] ~~**日程页空状态无图**~~——**已修（2026-10-01）**：`schedule.wxml` 补上 `src="/assert/icon/empty.png"`

## P1 · 设计体系改造（详见 [roadmap.md](roadmap.md)）

- [x] ~~在 `app.wxss` 建立 design tokens（色彩/字号/圆角/间距 CSS 变量），全局替换硬编码~~——**已完成（2026-10-01）**：30 个 token（色彩/字号/圆角/间距），全局替换约 600 处硬编码，校验无未定义引用；契约与规则见 [design-system.md](../design-system.md)。`--sp-*` 间距 token 已定义，off-grid 间距的收敛需配合视觉走查，留待后续
- [x] ~~收敛主色：现为 `#1296db` / `#07c160` / `#007aff` / `#667eea` 四种并存，需选定唯一品牌色~~——**已完成（2026-10-01）**：统一为暖橙两档（`--brand` / `--brand-strong`），微信绿仅保留成功语义；字号 15 种→6 档、圆角 20 种→4 档
- [ ] 统一图标体系：日程页 Unicode 字符（`〈` `✎` `✕` `☰`）、`assert/icon/*.png`、`images/icons/` 三套并存——**颜色与图形已统一（2026-10-01）**：`assert/icon/` 全部重建为 Tabler Icons（24 格网格 / 2.25 描边 / outline+filled 配对），构建管线见 [tools/icons/README.md](../../tools/icons/README.md)、对比图见 [icon-redesign-compare.png](../design/icon-redesign-compare.png)；**三套体系的结构性合并仍未做**（`images/icons/` 死资源与日程页 Unicode 字符）
- [ ] 抽公共组件：empty-state、bottom-sheet、icon、cell（消除 4 处重复弹层、3 处不同空状态）
- [ ] 首页信息架构重排：移除 5 个「开发中」占位入口，AI 对话改为独立入口

## P2 · 资源与死代码清理

- [ ] 删除 `pages/logs/` 模板死页面（无任何跳转入口），并从 `app.json` 移除注册
- [ ] 删除 `cloudfunctions/quickstartFunctions/` 模板残留云函数
- [ ] 清理 `miniprogram/images/icons/` 中 17 个未引用模板图标（仅 `search.png` 在用）
- [ ] `assert/icon/logo.png` 与 `default-avatar.png` 内容重复（各 488KB），去重并将头像压缩至 50KB 内
- [ ] `more` 页菜单项补充图标（profile / settings / feedback / about / 退出）——可直接走 [tools/icons/](../../tools/icons/README.md) 管线新增；或统一改为图标字体方案
- [ ] **（隐患，非缺陷）** 首页 3 张轮播图指向旧云环境 `prod-1gra11xn834ed9aa`，而 `app.js` 初始化的是 `cloud1-0gpdzlered1eb63e`。2026-10-01 实测可正常访问（该桶公有读），但旧环境一旦被删除图片即失效。可选加固：迁移到当前环境并改用 `cloud://` fileID

## P3 · 功能待做（合并自原 todo.md 与 README）

- [ ] 开发成长数据可视化页面（首页「成长数据」入口已占位）
- [ ] 实现成长趋势分析功能
- [ ] 添加里程碑统计功能
- [ ] 实现语音录入功能，集成微信语音识别 API 到备忘录和瞬间
- [ ] 实现图片懒加载，优化瞬间页面无限滚动（分页加载）
- [ ] 完善 AI 对话体验（加载状态、错误处理、上下文记忆）
- [ ] 为云函数补充输入验证和权限控制

## 已完成（历史记录）

- [x] 2026-10：底部导航改为自定义浮空胶囊 tabBar（`custom: true` + `custom-tab-bar/` 组件）——原生 tabBar 无法做圆角/浮空/阴影；同步处理了 3 处冲突（日程页两个圆按钮、瞬间页发布 FAB 抬高避让，评论输入框弹出时隐藏浮空栏），并修正日程页 `.popup-mask` 层级低于浮空栏的 bug；尺寸契约见 [design-system.md](../design-system.md)，预览见 [tabbar-floating-preview.png](../design/tabbar-floating-preview.png)
- [x] 2026-10：图标体系重建——`assert/icon/` 全部换成 Tabler Icons（同一网格/描边/圆头端点，tabBar 四组改为同形 outline→filled 配对；修正「成长数据=叶子」「工具=日历」等语义错配），24 个文件体积 96KB→44KB（-54%）；构建管线与 MIT 许可归档于 [tools/icons/](../../tools/icons/README.md)
- [x] 2026-10：设计体系第一步 + P0 缺陷清零——design tokens 落地（30 个 token、约 600 处硬编码替换）、主色收敛为暖橙两档、图标集统一换色、3 项 P0 修复；另修正一处文档误判（轮播图实测非死链）。详见本文件 P0 / P1
- [x] 安全改造：`addLike` / `removeLike` / `addComment` / `deleteComment` / `getLikes` / `getComments` 云函数化（含用户验证、作者/管理员鉴权），前端由直接读写数据库改为云函数调用
- [x] 2026-09：AI 对话由通义千问 DashScope 迁移至硅基流动（`deepseek-ai/DeepSeek-V4-Flash`），见 [../ai-config.md](../ai-config.md)
- [x] 2026-10：文档体系重组，`docs/` 目录建立，README 改为项目简介 + 文档地图
- [x] 数据库每日灾备方案落地（详见 [../ops-backup.md](../ops-backup.md)）
