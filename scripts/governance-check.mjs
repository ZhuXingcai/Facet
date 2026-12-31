#!/usr/bin/env node
// Zero-dependency code governance & ratchet baseline check.
// Tracks structural debt metrics and ensures they only stay flat or decrease.
//
// Usage:
//   node scripts/governance-check.mjs                  # check against baseline
//   node scripts/governance-check.mjs --json           # output JSON report
//   node scripts/governance-check.mjs --update-baseline # refresh baseline file

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE_REL = 'scripts/governance-baseline.json'
const CODE_DIRS = ['src', 'mcp/src', 'server/src', 'scripts']
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs'])
const SELF_FILES = new Set(['scripts/governance-check.mjs', 'scripts/governance-check.test.mjs'])
const LONG_FILE_THRESHOLD = 400
const HARD_WAIT_MS_THRESHOLD = 500

function walkFiles(dir, rootDir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) {
      continue
    }
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, rootDir, out)
    } else if (entry.isFile()) {
      out.push({ full, rel: path.relative(rootDir, full).split(path.sep).join('/') })
    }
  }
  return out
}

function isTestFile(rel) {
  return /\.(test|spec)\.[a-z]+$/i.test(rel)
}

export function scanWorkspace(rootDir = DEFAULT_ROOT) {
  const sourceFilesOver400Lines = []
  const silentCatches = []
  const staleEslintDisables = []
  const tsAnyAndIgnore = []
  const e2eHardWaits = []

  for (const relDir of CODE_DIRS) {
    for (const { full, rel } of walkFiles(path.join(rootDir, relDir), rootDir)) {
      if (!CODE_EXTS.has(path.extname(rel)) || SELF_FILES.has(rel)) continue
      const text = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n')
      const lines = text.split('\n')

      if (!isTestFile(rel) && lines.length > LONG_FILE_THRESHOLD) {
        sourceFilesOver400Lines.push({ path: rel, lines: lines.length })
      }

      // Multi-line silent catch detection; allow explicit /* intentional-ignore: ... */
      const catchRegex = /catch\s*(?:\([^)]*\))?\s*\{([\s\S]{0,160}?)\}/g
      for (const m of text.matchAll(catchRegex)) {
        const rawBody = m[1]
        if (/intentional-ignore/i.test(rawBody)) continue
        const stripped = rawBody.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').trim()
        if (stripped === '') {
          const line = text.slice(0, m.index).split('\n').length
          silentCatches.push(`${rel}:${line}`)
        }
      }

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()
        if (/eslint-disable/.test(line)) {
          staleEslintDisables.push(`${rel}:${i + 1}`)
        }
        if (/@ts-ignore\b|@ts-expect-error\b/.test(line)) {
          tsAnyAndIgnore.push(`${rel}:${i + 1}`)
        } else if (!trimmed.startsWith('//') && !trimmed.startsWith('*') && /\bas\s+any\b|:\s*any\b/.test(line)) {
          tsAnyAndIgnore.push(`${rel}:${i + 1}`)
        }
      }
    }
  }

  for (const { full, rel } of walkFiles(path.join(rootDir, 'e2e'), rootDir)) {
    if (!rel.endsWith('.ts') && !rel.endsWith('.js')) continue
    const text = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n')
    for (const m of text.matchAll(/waitForTimeout\s*\(\s*(\d+)/g)) {
      if (Number(m[1]) >= HARD_WAIT_MS_THRESHOLD) {
        const line = text.slice(0, m.index).split('\n').length
        e2eHardWaits.push(`${rel}:${line} (${m[0]})`)
      }
    }
  }

  sourceFilesOver400Lines.sort((a, b) => b.lines - a.lines || a.path.localeCompare(b.path))
  return {
    metrics: {
      sourceFilesOver400Lines: sourceFilesOver400Lines.length,
      silentCatches: silentCatches.length,
      staleEslintDisables: staleEslintDisables.length,
      tsAnyAndIgnore: tsAnyAndIgnore.length,
      e2eHardWaits: e2eHardWaits.length,
    },
    details: {
      sourceFilesOver400Lines: sourceFilesOver400Lines.slice(0, 15),
      silentCatches,
      staleEslintDisables,
      tsAnyAndIgnore,
      e2eHardWaits,
    },
  }
}

export function evaluateAgainstBaseline(metrics, baselineMetrics) {
  const violations = []
  const improvements = []
  for (const [key, limit] of Object.entries(baselineMetrics)) {
    const current = metrics[key] ?? 0
    if (current > limit) {
      violations.push({ metric: key, current, limit, delta: current - limit })
    } else if (current < limit) {
      improvements.push({ metric: key, current, limit, delta: limit - current })
    }
  }
  return { ok: violations.length === 0, violations, improvements }
}

function main() {
  const args = new Set(process.argv.slice(2))
  const update = args.has('--update-baseline')
  const asJson = args.has('--json')
  const baselinePath = path.join(DEFAULT_ROOT, BASELINE_REL)
  const scan = scanWorkspace(DEFAULT_ROOT)

  if (update) {
    const payload = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString().slice(0, 10),
      note: 'Ratchet baseline: metrics may stay flat or decrease; regressions fail govern:check.',
      metrics: scan.metrics,
    }
    fs.writeFileSync(baselinePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
    console.log(`[govern] 已刷新基线 ${BASELINE_REL}:`, scan.metrics)
    return
  }

  if (!fs.existsSync(baselinePath)) {
    console.error(`[govern] 缺少基线文件 ${BASELINE_REL}，请先运行 npm run govern:update-baseline`)
    process.exit(1)
  }

  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
  const result = evaluateAgainstBaseline(scan.metrics, baseline.metrics)

  if (asJson) {
    console.log(JSON.stringify({ ok: result.ok, metrics: scan.metrics, baseline: baseline.metrics, ...result }, null, 2))
    process.exit(result.ok ? 0 : 1)
  }

  console.log('代码治理棘轮检查：')
  for (const [key, limit] of Object.entries(baseline.metrics)) {
    const cur = scan.metrics[key]
    const mark = cur > limit ? '✖' : cur < limit ? '↓' : '✔'
    console.log(`  ${mark} ${key}: ${cur} (基线 ≤ ${limit})`)
  }

  if (!result.ok) {
    console.error('\n✖ 检测到治理指标恶化（违反棘轮约束）：')
    for (const v of result.violations) {
      console.error(`  - ${v.metric}: 当前 ${v.current} > 基线 ${v.limit}（新增 +${v.delta}）`)
      const sample = scan.details[v.metric]
      if (Array.isArray(sample) && sample.length > 0) {
        console.error(`    示例: ${sample.slice(0, 5).map((x) => (typeof x === 'string' ? x : `${x.path} (${x.lines}L)`)).join(', ')}`)
      }
    }
    console.error('请修复新增问题（静默吞错若确属合理降级，请加 /* intentional-ignore: 原因 */）。')
    process.exit(1)
  }

  if (result.improvements.length > 0) {
    console.log('\n🎉 发现存量债务下降，可运行 `npm run govern:update-baseline` 收紧基线！')
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
