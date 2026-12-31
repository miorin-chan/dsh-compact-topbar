# 文档索引

- [使用说明（中文）](../README.zh.md) / [English README](../README.md)：安装、用法与限制。
- [产品设计](../DESIGN.md)：目标体验、范围边界与成功标准。
- [实现说明](IMPLEMENTATION.md)：插槽遮蔽边界、无搬运 CSS Grid 托盘、层叠顺序与宿主 DOM 标记。
- [详情页中文文案](DETAIL.zh.md) / [Detail English](DETAIL.md)：插件管理页展示的截图。
- [仓库约定](../AGENTS.md)：本插件专属维护与验证规则。
- 在 Arc 工作区的插件目录运行 `pnpm run build && node scripts/verify-web.mts`，
  验证手机上的短标题、长标题、子会话面包屑和子代理切换器避开侧栏开关。
  开合托盘时标题宽度保持不变，子代理箭头和祖先导航可独立操作。
