# 图标构建管线

小程序图标（`miniprogram/assert/icon/*.png`）由本目录的脚本从 **Tabler Icons** 源 SVG 生成，
不再从网上下载来源不明的图标，也不再手工绘制。

## 图标集来源与许可

- 图标集：[Tabler Icons](https://tabler.io/icons)（MIT License）
- 许可全文见 [`LICENSE-tabler.txt`](LICENSE-tabler.txt)（Copyright © 2020-2026 Paweł Kuna）
- 规范：24×24 网格、圆头端点（round cap/join）、**描边 2.25**（Tabler 默认为 2，本项目加粗以适配小尺寸显示）

## 为什么会有这套管线

原图标集是从多处拼凑的：描边粗细 9–51px 不等、实心与线性混用、tabBar 选中/未选中是两套不同图形
（首页的未选中版本甚至有一个与屋顶不相连的悬空烟囱）。改用同一图标集的 outline / filled 配对后，
四组 tabBar 都变成「同一图形、两种填充」，视觉重量也统一了。

## 颜色与尺寸约定

| 用途 | 颜色 | 尺寸 |
|---|---|---|
| 内容图标（点赞、评论、搜索、配图、视频…） | `#ff8c42`（`--brand`） | 96×96 |
| tabBar 选中 / 带文字与白底的图标 | `#db610f`（`--brand-strong`） | 96×96 |
| tabBar 未选中 | `#999999` | 96×96 |
| 压在主色实心上的图标（发布按钮） | `#ffffff` | 96×96 |
| AI 助手头像 | `#ff8c42` | 128×128 |
| 首页九宫格图标 | `#ff8c42` | 144×144 |
| 空状态大图 | `#ff8c42` | 256×256 |

颜色分两档是有意为之：`#ff8c42` 与白色对比度仅 2.31:1，不满足 WCAG 3:1；
文字与实心按钮改用 `#db610f`（3.67:1）。详见 `docs/plan/roadmap.md`。

## 重新生成

```bash
cd tools/icons
pnpm add @resvg/resvg-js        # 首次需要安装光栅化依赖

# 注意：必须用非硬化运行时签名的 node（如 fnm / nvm 安装的），
# 否则加载原生模块会报 "different Team IDs" 而失败。
~/.local/share/fnm/node-versions/v24.21.0/installation/bin/node build.cjs
```

生成的 PNG 在 `new/` 目录，确认无误后复制到 `miniprogram/assert/icon/`。

## 增删图标

1. 把源 SVG 放进 `svg/outline/` 或 `svg/filled/`（文件名即 Tabler 图标名）。
2. 在 `spec.json` 里加一条：`{"out":"目标文件名.png","glyph":"tabler名","variant":"outline|filled","color":"#色值","size":像素}`。
3. 重新运行 `build.cjs`。
4. 若改动涉及 tabBar，记得同步 `app.json` 的 `tabBar.color` / `selectedColor`。

## 已知待办

- `miniprogram/images/icons/` 下仍有 17 个未引用的模板图标；日程页仍有 Unicode 字符当图标
  （`〈` `✎` `✕` `☰`）。本管线只统一了 `assert/icon/`，三套图标体系合并到一套仍未完成。
- `assert/icon/` 中 `baby.png`、`family.png`、`parent.png`、`parent_avatar.png`、`ai.png`
  已确认 0 引用，可删除（见 `docs/plan/TODO.md` P2）。
