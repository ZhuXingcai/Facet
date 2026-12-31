// The local e2e gate: full suites belong to CI (its browser job), and the
// user works on this machine. Local runs must be targeted single tests
// (`-g "pattern"`), capped at two workers, and only when the machine is
// quiet. Every decision lands in scripts/.e2e-audit.log so the gate's
// behaviour is checkable after the fact.
//
// Usage: npm run test:e2e -- <playwright args…>
//   npm run test:e2e -- freeform-shape-tools.spec.ts -g "dashes a rect"
//
// Full-suite runs are refused locally unless DINGCARD_FULL_E2E=1 is set —
// an explicit, logged decision, not something that can happen by accident.

import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'

const AUDIT_LOG = path.resolve(import.meta.dirname, '.e2e-audit.log')
/** Above this 1-minute load average (POSIX), no local browser test may start. */
const LOAD_LIMIT = 10
/** Above this CPU utilization ratio on Windows (where os.loadavg() is always 0), refuse. */
const WIN_CPU_LIMIT = 0.85
/** Local runs never get more than this many browser workers. */
const WORKER_LIMIT = 2

const args = process.argv.slice(2)
const hasFilter = args.some((arg) => arg === '-g' || arg.startsWith('--grep='))
const fullRun = !hasFilter
const forced = process.env.DINGCARD_FULL_E2E === '1'

function snapshotCpuTotals() {
  let idle = 0
  let total = 0
  for (const cpu of os.cpus()) {
    idle += cpu.times.idle
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq
  }
  return { idle, total }
}

async function sampleWindowsCpuUtilization(windowMs = 250) {
  const start = snapshotCpuTotals()
  await new Promise((resolve) => setTimeout(resolve, windowMs))
  const end = snapshotCpuTotals()
  const deltaTotal = end.total - start.total
  const deltaIdle = end.idle - start.idle
  if (deltaTotal <= 0) return 0
  return Math.max(0, Math.min(1, 1 - deltaIdle / deltaTotal))
}

async function checkMachineLoad() {
  if (process.platform === 'win32') {
    const cpuRatio = await sampleWindowsCpuUtilization()
    return {
      metricText: `cpu=${(cpuRatio * 100).toFixed(0)}%`,
      overloaded: cpuRatio >= WIN_CPU_LIMIT,
      reason: `Windows CPU 占用 ${(cpuRatio * 100).toFixed(0)}% ≥ ${(WIN_CPU_LIMIT * 100).toFixed(0)}%`,
    }
  }
  const load = os.loadavg()[0]
  return {
    metricText: `load=${load.toFixed(1)}`,
    overloaded: load >= LOAD_LIMIT,
    reason: `load ${load.toFixed(1)} ≥ ${LOAD_LIMIT}`,
  }
}

function audit(metricText, verdict, note) {
  appendFileSync(
    AUDIT_LOG,
    `${new Date().toISOString()} ${metricText} verdict=${verdict} ${note} :: ${args.join(' ')}\n`,
  )
}

const loadState = await checkMachineLoad()

if (fullRun && !forced) {
  audit(loadState.metricText, 'REFUSED', 'full suite without DINGCARD_FULL_E2E=1 — full e2e belongs to CI')
  console.error(
    '已拒绝：本地不跑全量 e2e（全量归 CI 的 browser job）。\n'
    + '只跑和改动相关的单条用例：npm run test:e2e -- <spec 文件> -g "用例名"\n'
    + '确需本地全量（不该有）：DINGCARD_FULL_E2E=1 npm run test:e2e -- …（会记入审计日志）',
  )
  process.exit(1)
}

if (loadState.overloaded) {
  audit(loadState.metricText, 'REFUSED', loadState.reason)
  console.error(
    `已拒绝：机器负载过高（${loadState.reason}）。等空闲后再跑，或推给 CI。`,
  )
  process.exit(1)
}

const forwarded = args.some((arg) => arg.startsWith('--workers'))
  ? args
  : [...args, `--workers=${WORKER_LIMIT}`]
audit(loadState.metricText, forced ? 'ALLOWED-FULL' : 'ALLOWED', forced ? 'explicit DINGCARD_FULL_E2E=1' : 'targeted run')

const isWin = process.platform === 'win32'
const run = isWin
  ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npx.cmd', 'playwright', 'test', ...forwarded], {
      stdio: 'inherit',
      env: { ...process.env },
    })
  : spawnSync('npx', ['playwright', 'test', ...forwarded], {
      stdio: 'inherit',
      env: { ...process.env },
    })
process.exit(run.status ?? 1)
