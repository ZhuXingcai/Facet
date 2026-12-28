# DingCard Architecture & Product Decisions (ADR)

本目录用于记录 DingCard 的关键产品设计、交互架构与底层工程决策（Architecture Decision Records），确保每一次重要选型都有明确背景、对比依据、取舍代价与后续演进边界。

## 双层知识架构分工

为了同时保证**开源仓库干净合规**与**长期复杂项目的调研深度**，DingCard 采用双层知识管理机制：

1. **公开决策层（本目录 `docs/decisions/`）**：
   - 记录脱敏后的技术/产品决策（为什么选 A 不选 B、关键约束、验收门槛与影响模块）。
   - 所有提交到本目录的内容均遵循仓库 MIT 许可与公开协作规范，**禁止提交商业竞品私有截图、受版权保护的付费文档原文或未脱敏私有调研材料**。
2. **私有深度调研层（维护者本地 Obsidian 专属知识库）**：
   - 维护者在个人知识库按 `L0 总览 → L1 专题横向对比 → L2 竞品/开源保真档案 + 实机界面截图` 持续沉淀竞品交互、视觉标尺、开源项目源码剖析与渲染/导出基准测试。
   - 当某项调研转化为 DingCard 的正式路线图或架构变更时，将脱敏后的决策结论沉淀为本目录下的编号 ADR 文件（`NNNN-short-title.md`）。

## ADR 编号与索引

| 编号 | 标题 | 状态 | 日期 | 关联模块 |
| --- | --- | --- | --- | --- |
| [0001](./0001-research-knowledge-base-and-adr-workflow.md) | 建立双层项目调研知识库与 ADR 决策闭环 | Accepted | 2026-12-28 | `docs/`、`src/freeform/`、`src/templates/`、`mcp/`、`server/` |
| [0002](./0002-editor-visual-and-export-roadmap.md) | 画布内核、视觉系统与导出架构长期演进决策 | Accepted | 2026-12-28 | `src/freeform/`、`src/templates/`、`src/export*.ts`、`src/storage/`、`mcp/`、`server/` |

## 新建 ADR 模板

新增决策时按顺序编号（如 `0002-canvas-snapping-and-anchoring.md`），遵循以下精简结构：

```markdown
# NNNN · 决策标题

- **状态**：Proposed | Accepted | Superseded
- **日期**：YYYY-MM-DD
- **关联模块**：`src/...` / `mcp/...`

## 背景与待解决的问题
一句话说明当前痛点或版本演进目标。

## 备选方案对比
列出 2–3 个方案（含行业开源/通用范式对照）与各自核心优缺点。

## 最终决策与边界
明确选定方案、显式放弃项（Non-goals）以及开源协议合规边界。

## 验收标准与影响面
列出可验证的指标或测试锚点（对应轻量验证阶梯或 e2e 闸门用例）。
```
