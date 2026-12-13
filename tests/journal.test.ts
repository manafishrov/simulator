import assert from 'node:assert/strict'
import { test } from 'vitest'
import { Simulation } from '../src/physics.ts'
import { createStats } from '../src/stats.ts'
import { composition, createAlbum, exposure, type Sight } from '../src/album.ts'

function sight(id: Sight['id'], distance = 3, offset = 0): Sight {
  return { id, distance, offset }
}

test('stats preserve previous totals, reset each dive and never count the launch or ending', () => {
  let saved = JSON.stringify({
    dives: 5,
    metres: 120,
    deepest: 52,
    longest: 50,
    skills: ['deep'],
    completed: ['survey'],
  })
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, data: string) => {
      saved = data
    },
  }
  const stats = createStats(storage)
  const sim = new Simulation()
  sim.reset(0, -150, -88)
  stats.begin(sim)
  sim.time = 60
  sim.position.z -= 3
  sim.position.y -= 4
  sim.controller.depth = 10
  stats.sample(sim)
  stats.save()
  assert.deepEqual(stats.dive, { metres: 5, deepest: 10, seconds: 60 })
  stats.end()
  sim.time = 72
  sim.position.y -= 4
  stats.sample(sim)
  assert.deepEqual(stats.dive, { metres: 5, deepest: 10, seconds: 60 })
  assert(!stats.active)
  sim.reset(10, 40, 56, true)
  stats.begin(sim)
  assert.deepEqual(stats.dive, { metres: 0, deepest: 6, seconds: 0 })
  sim.time = 20
  sim.controller.depth = 57
  stats.sample(sim)
  stats.end()
  const totals = { dives: 7, metres: 125, deepest: 57, longest: 60 }
  assert.deepEqual(JSON.parse(saved), totals)
  assert.deepEqual(createStats(storage).totals, totals)
})

test('stats ignore invalid data and count dives when browser storage is blocked', () => {
  const stats = createStats({
    getItem: () => JSON.stringify({ metres: '200', dives: -4, deepest: 27, longest: null }),
    setItem: () => {
      throw Error('Storage unavailable')
    },
  })
  stats.begin(new Simulation())
  assert.deepEqual(stats.totals, { metres: 0, dives: 1, deepest: 27, longest: 0 })
  assert(!stats.persistent)
})

test('journal favours well-lit, steady, centred images at inspection distance', () => {
  assert.equal(composition(sight('kraft'), 0), 1)
  assert.ok(composition(sight('kraft', 8), 0) < 1)
  assert.ok(composition(sight('kraft', 3, 0.6), 0) < 1)
  assert.ok(composition(sight('kraft'), 0.7) < 1)
  const frame = new Uint8ClampedArray(4 * 1032)
  assert.equal(exposure(frame), 0)
  frame.fill(255, 4 * 1031)
  assert.equal(exposure(frame), 1)
})

test('a late JPEG callback cannot replace a better photo, even with IndexedDB disabled', (t) => {
  const callbacks: BlobCallback[] = []
  const data = new Uint8ClampedArray(4 * 1032)
  data.fill(255, 4 * 1031)
  const thumbnail = {
    getContext: () => ({ drawImage() {}, getImageData: () => ({ data }) }),
    toBlob: (callback: BlobCallback) => callbacks.push(callback),
  }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => thumbnail },
  })
  t.onTestFinished(() => {
    Reflect.deleteProperty(globalThis, 'document')
  })
  let changes = 0
  const album = createAlbum(new Set(['seal']), {} as HTMLCanvasElement, () => changes++)
  assert.equal(album.persistent, false)
  album.capture(1, 10, 0.5, [sight('seal', 4), sight('octopus')], false)
  album.capture(1.2, 11, 0, [sight('seal')], false)
  assert.equal(callbacks.length, 1)
  album.capture(1.3, 12, 0, [sight('seal')], true)
  callbacks[1](new Blob(['best']))
  callbacks[0](new Blob(['early']))
  const result = album.previews.get('seal')!
  assert.equal(changes, 1)
  assert.equal(result.depth, 12)
  assert.equal(album.eligible('seal', 10), false)
  URL.revokeObjectURL(result.url)
})
