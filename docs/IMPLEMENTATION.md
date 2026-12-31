# 实现说明

本文记录 `@miorin/dsh-compact-topbar` 的插槽策略、无搬运 CSS Grid 托盘机制、层叠顺序与依赖的宿主内部标记。

## 为什么不覆盖 `conversation.header` 或 `conversation.session.header`

`SlotCore` 对子插槽（`children`）实施全局唯一声明权，并在渲染时校验声明归属（越权抛出 `SlotOwnershipError`）。
`conversation.session.header` 声明了 `lineage`、`actions`、`utilities`、
`corner` 与 `views.actions` 五个子插槽并持有私有视图 Store，
因此插件仅在激活期通过负数优先级（`priority: -10`）遮蔽两个不含子插槽的叶子单插槽，
并在空闲单插槽 `conversation.header.leading` 挂载托盘控制器：

- `shell.leading`（`priority: -10`）：渲染左侧栏开关（叠加背景会话状态 `StateDot`），
  全局面板下附加返回对话按钮与 `sidebar.panellist` 当前面板标题。
- `conversation.header.leading` 监听标题与托盘内容，写入 `data-dsh-topbar-tray` 和 `data-dsh-ctb-row-*`，
  渲染悬浮卡片 `.dsh-ctb-tray-card`。
  当前标题支持点按和键盘开合，子代理切换器只将文字点击交给托盘。
  `Escape` 和外部指针关闭托盘。
- `conversation.session.header.corner`（`priority: -10`）只渲染右侧栏开关，
  经可选注入的 `ctx.sidebarRight.toggleExpanded()` 驱动。
  切换会话时关闭托盘。

## 无搬运 CSS Grid 排布

为了避免 React 协调 `removeChild` 时因节点被移走而报错，
插件**不对 React 拥有的节点调用 `appendChild` 或 `insertBefore`**。
样式仅在 `AppFrame` 带 `[data-dsh-compact-topbar]` 时生效，并通过 `> :not([data-rightbar-col])` 排除右侧栏内嵌会话：

- 将 `[data-conversation-header-leading]`、`.titleRow` 与 `.titleCluster` 设为 `display: contents`，
  让 `<nav>`、`.tabs`、`.headerActions`、`.headerUtilities`、
  `.headerCorner` 与托盘卡片 `.dsh-ctb-tray-card` 共同参与 `<header>` 的三行三列网格（顶栏行、
  视图标签行与左徽章右工具的操作行）。
- `<header>` 固定 `height: 44px; overflow: visible;`，展开托盘时仅让悬浮行溢出到底部，不改变对话滚动视口高度。
- 托盘收起时隐藏 `.headerActions`、`.tabs` 以及 `.headerUtilities` 中除灵动岛
  （`@deepseek-ai/dsh-client-ui-session-panel`）外的所有控件和原生 `contextMenu.button`。
- 托盘展开时，标题跨越整个网格，只给右侧栏开关和灵动岛预留原有空间，避免工具行的列宽挤压标题。
  `ResizeObserver` 跟踪两者宽度并更新 `--dsh-ctb-corner-width` 和 `--dsh-ctb-island-width`。
  灵动岛通过 `position: absolute` 固定在第一行右侧。即使不存在其他工具项（`data-dsh-ctb-row-utils="0"`），
  也将 `.headerUtilities` 设为 `display: contents` 以保证灵动岛仍然可见。

## 层叠顺序不变量

- 对话 `<header>`：`z-index: 14`（托盘浮于正文 `1` 与输入框 `9` 之上，低于窗口席位与全局浮层）。
- 窗口席位 `[data-shell-leading]`：`z-index: 15`。
- 全局浮层 `shell.overlay`：`z-index: 20`。
- 全屏右侧栏：`z-index: 40`。
- 左侧全宽抽屉：`z-index: 71`。
- 端口弹出的菜单与对话框：`z-index: 100+`。

## 需在 DSH 升级后复核的宿主标记

- `[data-shell-overlay]`、`[data-shell-leading]`
- `[data-sidebar-drawer]`、`[data-sidebar-collapsed]`、`[data-rightbar-col]`、`[data-rightbar-collapsed]`、`[data-rightbar-fullscreen]`
- `[data-slot="conversation.header"]`、`[data-slot="conversation.session.header"]`
- `[data-slot="conversation.session.header.actions"]`、`[data-slot="conversation.session.header.utilities"]`
- `[data-conversation-header-corner]`、`[data-conversation-tabs]`、`[data-session-panel-toggle]`、`[data-slot-factory="contextMenu.button"]`
- `[data-dsh-blank-header-anchor]`（来自 `@miorin/dsh-sidebar-anchors` 空白页右角锚点）
- `html[data-platform="darwin"]` 与 `html[data-fullscreen]`
- `localStorage` 键：`dsh.compact-topbar.scope.v1`
- Atlas 偏好服务：`atlas:@miorin/dsh-compact-topbar#topbar`
