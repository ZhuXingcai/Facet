import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { evaluateAgainstBaseline, scanWorkspace } from './governance-check.mjs'

function makeFixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dingcard-govern-'))
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content, 'utf8')
  }
  return dir
}

test('governance scan passes on clean workspace and catches all 5 regressions', (t) => {
  const cleanDir = makeFixture({
    'src/clean.ts': 'export function ok(x: number) {\n  try { return x + 1 } catch {\n    /* intentional-ignore: fallback */\n    return 0\n  }\n}\n',
    'e2e/clean.spec.ts': 'await page.waitForSelector(".card")\n',
  })
  t.after(() => fs.rmSync(cleanDir, { recursive: true, force: true }))

  const clean = scanWorkspace(cleanDir)
  assert.deepEqual(clean.metrics, {
    sourceFilesOver400Lines: 0,
    silentCatches: 0,
    staleEslintDisables: 0,
    tsAnyAndIgnore: 0,
    e2eHardWaits: 0,
  })
  assert.equal(evaluateAgainstBaseline(clean.metrics, clean.metrics).ok, true)

  const dirtyDir = makeFixture({
    'src/huge.ts': `${Array.from({ length: 405 }, (_, i) => `export const v${i} = ${i}`).join('\n')}\n`,
    'src/smells.ts': [
      'export function bad(x: any) {',
      '  // eslint-disable-next-line react-hooks/exhaustive-deps',
      '  try { return x as any } catch {',
      '  }',
      '}',
    ].join('\n'),
    'e2e/slow.spec.ts': 'await page.waitForTimeout(800)\n',
  })
  t.after(() => fs.rmSync(dirtyDir, { recursive: true, force: true }))

  const dirty = scanWorkspace(dirtyDir)
  const res = evaluateAgainstBaseline(dirty.metrics, clean.metrics)
  assert.equal(res.ok, false)
  assert.equal(res.violations.length, 5)
  assert.deepEqual(
    res.violations.map((v) => v.metric).sort(),
    ['e2eHardWaits', 'silentCatches', 'sourceFilesOver400Lines', 'staleEslintDisables', 'tsAnyAndIgnore'],
  )
})

test('governance ratchet reports improvements when debt decreases', () => {
  const res = evaluateAgainstBaseline(
    { sourceFilesOver400Lines: 50, silentCatches: 35, staleEslintDisables: 0, tsAnyAndIgnore: 1, e2eHardWaits: 2 },
    { sourceFilesOver400Lines: 52, silentCatches: 40, staleEslintDisables: 4, tsAnyAndIgnore: 2, e2eHardWaits: 3 },
  )
  assert.equal(res.ok, true)
  assert.equal(res.improvements.length, 5)
})
