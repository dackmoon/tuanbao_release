# 设计体系（Design System）

> 更新时间：2026-10-07
> 本文是**样式契约**：改任何样式之前先读这里。
> `docs/design/` 下的 brief 是历史记录（过去时），本文是现在与未来的规则。

## 一、唯一真源：`miniprogram/app.wxss`

所有颜色、字号、圆角、间距都定义在 `app.wxss` 的 `page` 选择器里。页面 wxss **只允许引用变量**：

```css
/* ✅ 对 */
color: var(--text-2);

/* ❌ 错：改一处配色就要翻遍所有页面 */
color: #666666;
```

改一个变量，全站生效。改动后建议做一次校验（确保没有引用不存在的变量导致样式静默失效）：

```bash
# 列出所有被引用的变量，与 app.wxss 中的定义对照
grep -rhoE "var\(--[a-z0-9-]+\)" miniprogram/pages | sort -u
```

## 二、色彩

### 品牌色按职责分档（有意为之，不要合并）

| Token | 值 | 用途 | 与白色对比度 |
|---|---|---|---|
| `--brand` | `#ff8c42` | 图标、装饰、浅色底 | 2.31:1（**不可承载文字，也不宜做白字底**） |
| `--brand-strong` | `#db610f` | 图标、大字号强调和非文字装饰 | 3.67:1（不用于普通字号白字按钮） |
| `--brand-action` | `#c45108` | 普通字号品牌文字、主按钮、tabBar 选中 | **4.64:1** ✓ |
| `--brand-soft` | `#fff3e9` | 品牌色浅底（如日期胶囊） | — |
| `--brand-deep` | `#e8732a` | 渐变暗端、按压态 | — |

`--brand` 和 `--brand-strong` 保留品牌表现力，`--brand-action` 专门保证普通字号文字和白字按钮的可读性。不要因为三者色相接近而合并。

### 语义色

| Token | 值 | 用途 |
|---|---|---|
| `--success` / `--success-deep` | `#07c160` / `#06ad56` | **仅成功态**（微信绿不再充当主色） |
| `--success-action` | `#057a3e` | 白字微信登录/成功按钮（对白色 5.44:1） |
| `--warning` | `#ff9500` | 提醒、待办强调 |
| `--danger` / `--danger-soft` | `#ff4d4f` / `#fff0f0` | 删除、错误 |
| `--disabled` | `#cccccc` | 禁用态（原先 `#cccccc` 与 `#9be6b4` 两种并存，已统一） |

### 文字与背景

- 文字三档：`--text-1` `#292929` / `--text-2` `#666666` / `--text-3` `#999999`
- 背景与分隔：`--bg-page` `#f7f7f7` / `--bg-card` `#ffffff` / `--divider` `#efefef`
- 暖色页面：`--surface-page-start` `#fff6ee` / `--surface-page-end` `#fdf9f6`
- 实体表面：`--surface-solid` 引用 `--bg-card`；次级暖色底板 `--surface-subtle` 引用 `--brand-soft`
- 玻璃表面：`--surface-glass`（0.62 白）/ `--surface-glass-strong`（0.76 白）/ `--glass-blur`（20rpx）

玻璃只用于背后存在可见内容变化的少数悬浮层。长文本、表单、滚动列表和弹层正文使用实体表面。

### 有意保留的字面量（不是遗漏，别"顺手"改掉）

- **白色文字**（`color: #ffffff` / `#fff`，约 35 处）：压在彩色底上，白色是唯一选择，无需 token 化
- **日程任务的暖黄色底**（`#fff4b8`）：内容级配色，不属于品牌体系
- **遮罩和媒体覆盖层的半透明黑色**：透明度随承载内容调整，不作为品牌色 token

## 三、字号 / 圆角 / 间距

**字号 6 档**（rpx）

| Token | 值 | 典型用途 |
|---|---|---|
| `--fs-xs` | 22 | 辅助说明、角标 |
| `--fs-sm` | 24 | 次要信息、计数 |
| `--fs-md` | 28 | 正文默认 |
| `--fs-lg` | 32 | 小标题、按钮 |
| `--fs-xl` | 40 | 页面标题 |
| `--fs-display` | 48 | 数字展示 |

**圆角 4 档**（rpx）：`--radius-s` 8（小控件）/ `--radius-m` 16（卡片）/ `--radius-l` 24（大卡片、弹层）/ `--radius-pill` 999（胶囊、圆形）

**间距 4 档**（rpx，8 的倍数）：`--sp-1` 8 / `--sp-2` 16 / `--sp-3` 24 / `--sp-4` 32

> 现状说明：间距 token 已定义，但页面里仍有大量 off-grid 间距（10rpx、15rpx、20rpx 等）。收敛间距会改变布局，**必须配合视觉走查单独做**，属待办项，不要顺手批量替换。

## 四、图标

- **来源**：Tabler Icons（MIT License）。构建管线、源 SVG 与许可全文见 [tools/icons/README.md](../tools/icons/README.md)
- **规范**：24 格网格 / **描边 2.25**（Tabler 默认为 2，本项目加粗以适配小尺寸显示）/ 圆头端点
- **tabBar 必须用同一图形的 outline + filled 配对**，不能是两个不同图形。改造前的病就是这样：首页未选中是方角房子带一根悬空烟囱，选中却是另一栋圆角实心房子，点击时图形会"跳"
- 颜色与尺寸约定：内容图标 `#ff8c42` 96px；tabBar 选中图标 `#c45108` 96px；tabBar 未选中 `#666666` 96px；AI 头像 128px；九宫格 144px；空状态大图 256px

## 五、底部导航（自定义浮空 tabBar）

原生 tabBar 无法做圆角、浮空、阴影，故 `app.json` 设 `"tabBar": { "custom": true }`，由 [`miniprogram/custom-tab-bar/`](../miniprogram/custom-tab-bar/index.js) 接管渲染。预览见 [docs/design/tabbar-floating-preview.png](design/tabbar-floating-preview.png)。

尺寸契约（定义在 `app.wxss`）：

| Token | 值 | 含义 |
|---|---|---|
| `--tabbar-height` | 108rpx | 胶囊高度 |
| `--tabbar-gap` | 20rpx | 距屏幕底部的间距（安全区之外） |
| `--tabbar-side` | 24rpx | 左右内缩 |
| `--tabbar-top` | `calc(gap + height)` = 128rpx | 底部固定元素需避让的总高度 |
| `--tabbar-clearance` | 176rpx | 页面内容需预留的底部空间 |

**五条必须遵守的规则**

1. **每个 tab 页都要在 `onShow` 里同步选中态**：
   ```js
   this.getTabBar().setData({ selected: N, hidden: false })
   ```
   漏掉会导致从其他 tab 切回来时高亮错位（custom tabBar 不像原生那样自动管理）。
2. **底部固定元素必须避让**：`bottom: calc(var(--tabbar-top) + 40rpx + env(safe-area-inset-bottom))`
   已处理：日程页 `.add-btn` / `.task-mgmt-btn`、瞬间页 `.publish-btn`。
3. **页面内容要留底部空间**：普通页面可使用根容器 `padding-bottom`；`scroll-view` 必须在内容末尾放置避让节点，不能直接用大额 `padding-bottom` 压缩可视高度。
   已处理：首页/日程/更多使用根容器避让；瞬间页使用 `.moments-bottom-spacer`。
4. **弹层遮罩的 z-index 必须高于浮空栏**（栏为 `999`）。本项目的遮罩统一用 `1000` / 弹层 `1001`——
   日程页曾有 `.popup-mask: 100` / `.popup-container: 101`，会让浮空栏飘在遮罩之上，已修正。
5. **需要临时隐藏浮空栏时**用 `this.getTabBar().setData({ hidden: true })`。
   已处理：瞬间页评论输入框弹出时让位（键盘 + 输入框会与原位置冲突）。

## 六、改样式时的硬规则

1. **不写死**色值、字号、圆角——一律用 token
2. **一个强调色**：品牌暖橙。微信绿只用于成功态，不做主色
3. **一套圆角体系**：四档选一，不在同一页混用不同档位
4. **普通字号白字/品牌文字按钮使用 `--brand-action`**；微信登录或成功按钮使用 `--success-action`
5. **新增图标走 `tools/icons/` 管线**，不从网上零散下载、不手工绘制
6. 空状态、加载态、错误态要成套提供；按压态用 `scale(0.98)` 之类的轻反馈
7. `scroll-view` 位于纵向 Flex 容器时，必须具有可计算高度；常用组合为 `height: 0; min-height: 0; flex: 1`
8. 半透明表面上的有效信息至少使用 `--text-2`；`--text-3` 仅用于输入占位等非关键信息
