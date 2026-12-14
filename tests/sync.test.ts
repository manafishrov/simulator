import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'vitest'
import { measureHull } from '../scripts/hull.ts'
import hull from '../src/hull.json' with { type: 'json' }

test('the sealed displacement, drag sections and motor geometry match the pinned app model', async () => {
  const model = readFileSync(new URL('../public/manafish.glb', import.meta.url))
  assert.deepEqual(JSON.parse(await measureHull(model)), hull)
  assert(hull.mass > 2 && hull.mass < 4)
  assert(hull.inertia.every((i) => i > 0))
  assert(hull.sections.every((s) => s.area > 0))
})

test('a standalone controller update validates both files before replacing the previous pin', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'manafish-controller-'))
  t.onTestFinished(() => rmSync(cwd, { recursive: true, force: true }))
  const script = fileURLToPath(new URL('../scripts/sync.ts', import.meta.url))
  const run = (...args: string[]) => spawnSync('bun', [script, ...args], { cwd, encoding: 'utf8' })
  const update = () => run('--controller', 'controller-v1.0.0.wasm')
  const bytes = readFileSync(new URL('../src/controller.wasm', import.meta.url))
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const metadata = { revision: 'a'.repeat(40), abi: 1, sha256 }
  const manifest = join(cwd, 'manafish.lock.json')
  const installed = join(cwd, 'src/controller.wasm')
  const sidecar = join(cwd, 'controller-v1.0.0.json')
  const candidate = join(cwd, 'controller-v1.0.0.wasm')
  writeFileSync(manifest, JSON.stringify({ app: { files: {} }, firmware: { files: {} } }))
  writeFileSync(candidate, bytes)
  writeFileSync(sidecar, JSON.stringify(metadata))
  const result = update()
  assert.equal(result.status, 0, result.stderr)
  const pin = readFileSync(manifest, 'utf8')
  assert.deepEqual(JSON.parse(pin)['mcu-firmware'], {
    revision: metadata.revision,
    files: { 'src/controller.wasm': sha256 },
  })
  assert.equal(run().status, 0)

  for (const [patch, error] of [
    [{ revision: null }, /MCU commit/],
    [{ abi: 2 }, /Unsupported controller ABI/],
    [{ sha256: '0'.repeat(64) }, /digest mismatch/],
  ] as const) {
    writeFileSync(sidecar, JSON.stringify({ ...metadata, ...patch }))
    const rejected = update()
    assert.notEqual(rejected.status, 0)
    assert.match(rejected.stderr, error)
  }
  writeFileSync(sidecar, JSON.stringify(metadata))
  writeFileSync(candidate, bytes.subarray(0, 100))
  assert.match(update().stderr, /digest mismatch/)
  assert.equal(readFileSync(manifest, 'utf8'), pin)
  assert.deepEqual(readFileSync(installed), bytes)
  writeFileSync(installed, bytes.subarray(0, 100))
  assert.match(run().stderr, /controller.wasm differs from manafish.lock.json/)
})

test('a cockpit refresh gives Vite fresh file timestamps even with reproducible package dates', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'manafish-cockpit-'))
  t.onTestFinished(() => rmSync(cwd, { recursive: true, force: true }))
  const script = fileURLToPath(new URL('../scripts/sync.ts', import.meta.url))
  cpSync('vendor', join(cwd, 'vendor'), { recursive: true })
  const digest = createHash('sha256').update(readFileSync('vendor/cockpit.tgz')).digest('hex')
  const manifest = {
    app: { files: { 'vendor/cockpit.tgz': digest } },
    firmware: { files: {} },
    'mcu-firmware': { files: {} },
  }
  writeFileSync(join(cwd, 'manafish.lock.json'), JSON.stringify(manifest))
  const start = Math.floor(Date.now() / 1000) * 1000
  const result = spawnSync('bun', [script], { cwd, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const shader = join(cwd, '.cockpit/features/rovModel/printShader.ts')
  assert(statSync(shader).mtimeMs >= start)
})
