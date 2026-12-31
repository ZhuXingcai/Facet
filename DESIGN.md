# 琢面 · Facet 设计规范

更新：2026-12-29

## 方向
瑞士双专色 Risograph 叠印（W12 先锋出版）：冷白新闻纸底面、浓墨结构、荧光朱红与深钴蓝双专色语义分工，配高反差暗房深色模式；参考 Canva / Gamma / Figma 的视觉优先密度，界面零解释噪音（用户确认）。

## 品牌资产（不动）
- 产品名锁定为 **琢面 · Facet**，前端用户可见文案、Logo、Favicon 与页面标题严禁出现旧品牌名（用户确认）。
- 标志：三切面几何棱镜 `F` 图标（顶白纸面、中朱红 `#FF3B30`、底钴蓝 `#1A44E6`，圆角炭墨底板），落盘路径 `src/logo.svg` 与 `public/favicon.svg`（用户确认）。
- 双专色体系：第一专色荧光朱红（暗房提亮）专指 Markdown 长文切面与安全区；第二专色深钴蓝（暗房提亮）专指自由画布、选中框、吸附标尺与体检通过（用户确认）。
- 品牌展示字标与大标题：`Noto Serif SC` 700/900 极粗衬线；界面骨架：`Space Grotesk` + `Noto Sans SC`；工程数字标尺：`JetBrains Mono` 等宽数字（用户确认）。

## 语义角色
共享变量统一定义在 `src/ui/tokens.css`，浅色冷白新闻纸与暗房深色双主题共用同一组语义变量，改皮肤只改源头变量（Agent 推断）：
- `--bg` / `--bg-sink` / `--surface`：工作台纸底、画布点阵舞台与卡片/顶栏纯面，维持冷中性微灰阶层（Agent 推断）。
- `--text` / `--text-2` / `--text-3`：主文字、次级导航与低优先级元数据，双主题正文对比度须 ≥ 4.5:1（Agent 推断）。
- `--sys-md` / `--sys-ff`：Markdown 长文切面朱红与自由画布钴蓝，仅用于引擎徽章、色点、选中描边与安全区提示，不作大面积背景平铺（用户确认）。
- `--btn` / `--on-btn`：每屏最多 1 个实心墨黑全胶囊主按钮；导出确认与画布焦点用 `--canvas-select` 钴蓝（用户确认）。
- 字体与数字：页面主标题和板块标题用衬线展示体；导航、按钮与表单用无衬线；比例（3:4）、像素尺寸、页数与体检分（21/21）一律等宽数字（用户确认）。
- 形状与图标：画布作品与微缩图用锐利 4px 切角；主按钮、搜索框、筛选胶囊与悬浮上下文工具栏统一全胶囊；图标统一 20×20 栅格硬直角收口（`square`/`miter`）炭墨骨架 + 单点朱红/钴蓝实心切面（用户确认）。
- 动效：短促利落（120–180ms 减速），`@media (prefers-reduced-motion: reduce)` 下全面停用动画（Agent 推断）。

## 可用组件
- 样式入口：`src/ui/tokens.css`（全站变量）、`src/ui/controls.css`（胶囊按钮与表单控件）、`src/ui/shell.css`（顶栏与侧栏外壳）、`src/ui/app.css`（工作台与模板画廊）、`src/ui/freeform.css`（自由画布与悬浮上下文栏）。
- 图标入口：`src/ui/icons.tsx`（统一沉淀 W12 硬直角双专色切面图标，新页面先复用这里，不另引圆角线性图标）。
- 交互式设计系统样板库：Open Artifacts `琢面 · Facet W12 设计系统`（含完整 Token、10 枚双专色图标 SVG 与 5 个活组件卡片）。

## 工程契约（不可破坏）
- E2E 锁定尺寸：`src/ui/shell.css` 与 `src/ui/tokens.css` 中的 `--app-header-height`（52px）、`--workspace-toolbar-height`（50px）、`--control-height`（32px）与编辑器 44px 触控按钮高度不可改动（Agent 推断）。
- 持久化键名与工具兼容：既有 `localStorage` 键名与 `src/app/aiClients.ts` 中的 CLI 协议命令保持原样，避免老用户数据丢失或单测失败（Agent 推断）。
- 中英双语同步：改动 TSX 里的 `t('...')` 中文文案时，必须同步更新 `src/i18n/en/` 并通过 `src/i18n/i18n.test.ts`（Agent 推断）。

## 用户取舍
- 2026-12-29：品牌完全独立为「琢面 · Facet」，视觉定调 W12 瑞士双专色 Risograph，优先打磨产品内部 UI（档位 2），落地页延后至产品完成后再做（用户确认）。
- 2026-12-29：升级为「极粗衬线展示标题 + 等宽工程标尺 + 硬直角双专色印版图标」体系，增强品牌辨识度（用户确认）。
- 2026-12-29：参照 Canva / Gamma / Figma 大幅删减补充性解释文案——首页启动卡不写功能段落、模板缩略图不放介绍小字、导出选项保持单行、项目卡片只留封面 + 标题 + 比例页数 + 时间（用户确认）。

## 不要做
- 禁止使用绿色、荧光紫、蓝紫渐变或玻璃拟态发光作为主视觉点缀（用户确认）。
- 禁止在工作台、模板封面、抽屉标题或导出卡片中堆砌多行功能解释句与营销口号（用户确认）。
- 禁止把自由画布上下文栏做成整屏空白白条——未选图层时显示页面快捷胶囊，选中图层时显示紧凑悬浮药丸栏 + 就近动作条（用户确认）。

## 待迁移
- `src/ui/tokens.css`、`src/ui/controls.css`、`src/ui/shell.css`、`src/ui/app.css`、`src/ui/freeform.css`：待按 W12 变量与全胶囊规范迁移。
- `src/app/HomePage.tsx`、`src/app/Workbench.tsx`、`src/app/TemplatesPage.tsx`：待按极简双引擎启动与去重双搜索重构。
- `src/freeform/FreeformContextToolbar.tsx`、`src/freeform/FreeformWorkspace.tsx`：待升级悬浮药丸栏、就近动作条与安全区开关。
- `src/logo.svg`、`public/favicon.svg`、`index.html`、`src/ui/icons.tsx`：待替换为琢面三切面棱镜标志与硬直角双专色图标。
