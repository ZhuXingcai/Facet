#!/usr/bin/env node
// Local lightweight verification ladder defined by AGENTS.md.
// Runs every non-browser check in order with per-step timing and clear failure hints.
// Never invokes full Playwright E2E (that belongs to CI).

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const isWin = process.platform === 'win32'
const npmCmd = isWin ? 'npm.cmd' : 'npm'
const npxCmd = isWin ? 'npx.cmd' : 'npx'

const args = new Set(process.argv.slice(2))
const skipServer = args.has('--skip-server')
const skipMcp = args.has('--skip-mcp')

function checkDeps(relDir, label, installHint) {
  const target = path.join(root, relDir, 'node_modules')
  if (!existsSync(target)) {
    console.error(`[verify:local] 缺少 ${label} 依赖目录：${path.relative(root, target) || 'node_modules'}`)
    console.error(`  请先执行：${installHint}`)
    process.exit(1)
  }
}

checkDeps('.', '根目录前端', 'npm ci（或在 worktree 中复用主仓库 node_modules）')
if (!skipMcp) checkDeps('mcp', 'MCP 子包', 'npm --prefix mcp ci')
if (!skipServer) checkDeps('server', '后端子包', 'npm --prefix server ci')

const steps = [
  { name: 'TypeScript 类型检查', cmd: npxCmd, argv: ['tsc', '--noEmit'] },
  { name: '前端单元测试 (Vitest)', cmd: npmCmd, argv: ['run', 'test:unit'] },
  { name: '前端生产构建 (Vite)', cmd: npmCmd, argv: ['run', 'build'] },
  ...(!skipMcp
    ? [
        { name: 'MCP 生产构建', cmd: npmCmd, argv: ['--prefix', 'mcp', 'run', 'build'] },
        { name: 'MCP 单元测试', cmd: npmCmd, argv: ['--prefix', 'mcp', 'run', 'test'] },
      ]
    : []),
  ...(!skipServer
    ? [
        { name: '后端单元测试', cmd: npmCmd, argv: ['--prefix', 'server', 'test'] },
        { name: '后端 HTTP 冒烟', cmd: process.execPath, argv: ['server/smoke-test.mjs'] },
      ]
    : []),
  { name: '发布契约测试', cmd: process.execPath, argv: ['--test', 'scripts/release-readiness.test.mjs'] },
  { name: '代码治理棘轮检查', cmd: process.execPath, argv: ['scripts/governance-check.mjs'] },
  { name: '治理脚本自身单测', cmd: process.execPath, argv: ['--test', 'scripts/governance-check.test.mjs'] },
]

const totalStart = Date.now()
const results = []

for (const step of steps) {
  console.log(`\n▶ ${step.name} ...`)
  const start = Date.now()
  const useCmdWrapper = isWin && step.cmd !== process.execPath
  const run = useCmdWrapper
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', step.cmd, ...step.argv], {
        cwd: root,
        stdio: 'inherit',
        env: { ...process.env },
      })
    : spawnSync(step.cmd, step.argv, {
        cwd: root,
        stdio: 'inherit',
        env: { ...process.env },
      })
  const sec = ((Date.now() - start) / 1000).toFixed(1)
  if (run.status !== 0) {
    console.error(`\n✖ 失败：${step.name}（耗时 ${sec}s，退出码 ${run.status ?? 1}）`)
    process.exit(run.status ?? 1)
  }
  results.push({ name: step.name, sec })
  console.log(`✔ 通过：${step.name}（${sec}s）`)
}

const totalSec = ((Date.now() - totalStart) / 1000).toFixed(1)
console.log(`\n════════════════════════════════════════`)
console.log(`✔ 本地轻量验证全部通过（${results.length} 项，总耗时 ${totalSec}s）`)
for (const item of results) {
  console.log(`  - ${item.name}: ${item.sec}s`)
}
if (skipServer || skipMcp) {
  console.log(`⚠ 注意：本次跳过了 ${[skipMcp && 'mcp', skipServer && 'server'].filter(Boolean).join(', ')}，合并前请跑完整门禁。`)
}
