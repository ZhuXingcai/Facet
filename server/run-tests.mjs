#!/usr/bin/env node
// Cross-platform test runner for server/: discovers every *.test.mjs and *.test.js
// under src/ without relying on POSIX `find` or passing a directory directly to `node --test`.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const serverRoot = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.join(serverRoot, 'src')

function collectTests(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectTests(full, out)
    } else if (entry.isFile() && /\.test\.m?js$/i.test(entry.name)) {
      out.push(path.relative(serverRoot, full).split(path.sep).join('/'))
    }
  }
  return out
}

const extraArgs = process.argv.slice(2)
const files = collectTests(srcDir).sort()
if (files.length === 0) {
  console.error('No server test files found under server/src')
  process.exit(1)
}

const run = spawnSync(process.execPath, ['--test', ...extraArgs, ...files], {
  cwd: serverRoot,
  stdio: 'inherit',
  env: { ...process.env },
})
process.exit(run.status ?? 1)
