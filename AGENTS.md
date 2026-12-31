# 琢面 · Facet 仓库常设指令

这些规则对本仓库的任何 agent 会话生效。它们不是建议——违反其中任何一条都算事故。

## 品牌与仓库边界

- 本仓库是独立个人项目 **琢面 · Facet**（远端 `https://github.com/ZhuXingcai/Facet.git`），面向通用社媒图文/长文/海报创作并持续演进为跨境电商视觉资产生产平台。
- 历史参考项目仅作外部只读参考，严禁在产品文案、包名、环境变量、CLI、MCP 或文档中将其作为本体；MIT 第三方开源致谢仅保留在 `THIRD_PARTY_NOTICES.md`。
- **永久保留工作树**：严禁 `dev-govern` 或任何清理脚本移除 `optimize_oil_ui_frontend` 工作树与分支（其下包含未入 Git 的 `artifacts/琢面-facet-w12-设计系统/`，专用于前端视觉精调）。

## 测试与机器纪律（最重要）

这台机器是用户日常工作的电脑，不是 CI 机器。

1. **本地只跑轻量验证**：`npm run build`、`npx tsc --noEmit`、`npm run test:unit`、`npm --prefix mcp run test`、`npm --prefix mcp run build`、`npm --prefix server test`、`node server/smoke-test.mjs`、`node --test scripts/release-readiness.test.mjs`、`npm run govern:check`（可一键运行 `npm run verify:local`）。全套约一分钟。
2. **浏览器测试（Playwright）只能通过闸门**：`npm run test:e2e -- <spec 文件> -g "用例名"`。闸门（`scripts/e2e-guard.mjs`）会拒绝全量运行、拒绝负载 ≥ 10（Windows 下 CPU 占用 ≥ 85%）时的任何运行、并把每次决定记入 `scripts/.e2e-audit.log`。**不要绕过闸门直接调 `npx playwright test`。**
3. **全量 e2e 属于 CI**：push 之后看 GitHub Actions 的 browser job（那里显式设了 `FACET_FULL_E2E=1`）。本地永远不跑 437 条全套——哪怕"看起来很快"、"只是确认一下"、"机器现在很闲"。这一条没有例外，约定过一次违反它属于严重事故。
4. 跑任何浏览器测试前，闸门已经替你查了负载；如果你发现自己在想"先跑起来再说"，停。
5. 用户可能同时在这台机器上跑其他项目。负载高时先等，不要和用户抢 CPU。

## 交付协议

- 每个功能一个分支（`feat/…`），只允许 ff 合入 `master`；在分支上提交前，先在分支起点创建分支（不要直接在 `master` 上提交）。
- 每个分支的验证阶梯 = 上面的轻量验证集；全量 e2e 由推送后的 CI 承担。
- 远端推送直接执行 `git push origin <branch>`，GitHub CLI 直接使用 `gh`（本机直连可用，无需硬编码旧代理端口）。
- 发版（`0.X.0`）流程：版本级联（root + mcp 的 `npm version`、`mcp/server.json` 两处 `version`、`README.zh-CN.md` 徽章与 GHCR 镜像、`.env.example`、`docker-compose.yml`、`docs/deployment*.md`、`docs/backend-plan.md`、`CHANGELOG.md`、`scripts/release-readiness.test.mjs`）→ `npm run verify:local` 全绿 → push → CI 绿 → `git tag v0.X.0` 并推送 → 按需发布 GHCR / npm / MCP Registry 与 `gh release create v0.X.0 --latest`。
- `.zcodeignore` 不是本仓库的文件，永远不要提交它。

## 文档版本纪律

文档版本号和节点类型列表从代码常量生成（`FREEFORM_DOCUMENT_VERSION`、`FREEFORM_NODE_TYPES`），有漂移测试盯着——改文档结构前先看 `mcp/src/docs.test.ts` 和体积守卫上限。

## 开发约定（dev-flow）

- 快测：`npx vitest run {target}`（MCP：`npm --prefix mcp test -- {target}`；后端：`node --test server/src/{target}`）
- 重测：`npm run test:e2e -- <spec> -g "<用例名>"`（本地单条走闸门；全量 E2E 与 `npm run test:mcp:render` 归 CI）
- 门禁：`npm run verify:local`
- 部署：`git tag v0.X.0` 推送触发 GHCR 镜像与 npm 暂存工作流，随后按需触发 `publish-registry.yml` 与 `gh release create`
- 高风险：`src/freeform/document.ts`、`src/freeform/sceneDocument.ts`、`src/freeform/history.ts`、`src/storage/**`、`src/templates/registry.ts`、`mcp/src/core/**`、`mcp/src/render/**`、`server/src/**`、`.github/workflows/**`、`scripts/release-readiness.test.mjs`
- 禁改：`dist/**`、`mcp/dist/**`（另：`optimize_oil_ui_frontend` 工作树禁止清理）
