# 团宝儿的家园

基于微信小程序 + 微信云开发的家庭记录类项目，核心围绕宝宝成长过程中的日程、瞬间、备忘录和基础资料管理展开。

## 项目概览

- 小程序名称：`团宝儿的家园`
- 小程序 AppID：`wxcd240befbe03c7b8`
- 当前云环境 ID：`cloud1-0gpdzlered1eb63e`
- 主要能力：登录、日程管理、成长瞬间、备忘录、用户资料、首页 AI 对话

### 功能模块

- `首页`：快捷入口、未来 7 天日程聚合、AI 对话
- `日程`：日历视图、新增/编辑/删除日程、重复日程、操作记录管理
- `瞬间`：图文/视频动态、点赞、评论、动态详情与编辑
- `备忘录`：列表、搜索、彩色标签、批量删除
- `更多`：用户资料编辑、头像上传、退出登录

## 快速开始

1. 克隆仓库后，用微信开发者工具打开项目根目录（识别 `project.config.json`，前端代码在 `miniprogram/`）
2. 开通云开发，创建/选择云环境（见上方云环境 ID）
3. 右键 `cloudfunctions/` 下各云函数目录 →「上传并部署：云端安装依赖」
4. AI 对话功能需额外配置环境变量，见 [docs/ai-config.md](docs/ai-config.md)

## 文档地图

所有文档集中在 `docs/` 目录维护：

| 文档 | 内容 | 什么时候看 |
|---|---|---|
| [docs/design-system.md](docs/design-system.md) | **样式契约**：design tokens、品牌色为何分两档、字号/圆角/间距档位、图标规范 | **改任何样式之前** |
| [docs/architecture.md](docs/architecture.md) | 目录结构、页面清单、云函数分组、数据集合、待清理项 | 想了解代码组织 / 接手项目时 |
| [docs/ai-config.md](docs/ai-config.md) | AI 对话（硅基流动）的接入方式、Key 配置、排错 | 换 AI Key、换模型、AI 功能异常时 |
| [docs/ops-backup.md](docs/ops-backup.md) | 灾备方案整体设计与服务器落地情况 | 数据恢复、灾备维护时 |
| [docs/plan/TODO.md](docs/plan/TODO.md) | **唯一任务清单**：缺陷修复、改造、新功能 | 每次开发前找活干 / 完成后勾选 |
| [docs/plan/roadmap.md](docs/plan/roadmap.md) | 2026-10 整体 review 结论与三步走改进路线 | 做设计体系改造前 |
| [tools/icons/README.md](tools/icons/README.md) | 图标构建管线（Tabler Icons，MIT）：重新生成、增删图标 | 要加/改图标时 |
| [docs/design/](docs/design/) | 6 份历史设计 brief（各页面当初的原始需求）+ 图标重设计前后对比图 | 想了解某个页面为什么长这样 |
| [backup_snapshot/README.md](backup_snapshot/README.md) | 灾备脚本安装与使用命令 | 服务器上跑备份时 |
| [backup_snapshot/RESTORE.md](backup_snapshot/RESTORE.md) | 备份恢复操作手册 | 数据恢复实操时 |

> 设计 brief 是**历史记录**（各页面生成时的原始提示词，含互相矛盾的风格要求，这是设计不统一的根源），用于追溯决策，不代表未来方向。未来方向以 [docs/plan/roadmap.md](docs/plan/roadmap.md) 为准。

## 维护原则

- 新任务只加到 [docs/plan/TODO.md](docs/plan/TODO.md)，不再另开清单
- 修改 AI Key 只更新云函数环境变量 `SILICONFLOW_API_KEY`，不碰源码（详见 [docs/ai-config.md](docs/ai-config.md)）
- 需要配置的敏感信息（API Key 等）一律走云开发控制台的环境变量，不进仓库
- 文档更新跟随对应的代码改动一起提交
