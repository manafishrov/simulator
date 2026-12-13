import assert from 'node:assert/strict'
import test from 'node:test'
import { Simulation } from '../src/physics.ts'
import { createTraining, type Sight } from '../src/training.ts'
import { composition, createAlbum, exposure } from '../src/trainingPhotos.ts'
import { routeCount, speciesIds } from '../src/wildlife.ts'

function dive() {
  const messages: string[] = []
  const sim = new Simulation()
  sim.position.set(-17, -6, -180)
  sim.controller.depth = 6
  sim.current.set(0.25, 0, 0)
  let saved = ''
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  }
  const pilot = createTraining((message) => messages.push(message), storage)
  pilot.begin(sim)
  return { sim, pilot, messages, storage }
}

function sight(id: Sight['id'], distance = 3, offset = 0): Sight {
  return { id, distance, offset }
}

test('aircraft recovery needs a manual photo in this dive and a return to the surface', () => {
  const { sim, pilot } = dive()
  pilot.select('aircraft')
  assert.match(pilot.instruction(sim), /\d{3}° · ~\d+ m · Seabed near \d+ m/)
  pilot.sample(sim, [sight('sunderland')], false)
  pilot.sample(sim, [], true)
  assert.doesNotMatch(pilot.instruction(sim), /photographed/)
  pilot.sample(sim, [sight('sunderland')], true)
  assert.match(pilot.instruction(sim), /photographed/)
  pilot.end()
  sim.position.y = 0
  pilot.begin(sim)
  pilot.sample(sim, [], false)
  assert.equal(pilot.records.completed.length, 0)
  sim.position.y = -6
  pilot.sample(sim, [sight('sunderland')], true)
  sim.position.y = 0
  pilot.sample(sim, [], false)
  assert.deepEqual(pilot.records.completed, ['aircraft'])
  assert.equal(pilot.active, undefined)
})

test('hull survey checks motion, hull identity and horizontal separation', () => {
  const { sim, pilot, messages } = dive()
  pilot.select('survey')
  const wreck = [sight('blucher')]
  sim.velocity.x = 0.36
  pilot.sample(sim, wreck, true)
  assert.match(messages.at(-1)!, /Slow/)
  sim.velocity.x = 0.35
  pilot.sample(sim, wreck, true)
  sim.position.y -= 10
  sim.position.z -= 7.9
  pilot.sample(sim, wreck, true)
  assert.match(messages.at(-1)!, /at least 8 m/)
  sim.position.z -= 0.1
  pilot.sample(sim, [sight('kraft')], true)
  assert.match(messages.at(-1)!, /same wreck/)
  assert.equal(pilot.records.completed.length, 0)
  pilot.sample(sim, wreck, true)
  assert.deepEqual(pilot.records.completed, ['survey'])
})

test('inspection needs a stationary photo inside, then an exit', () => {
  const { sim, pilot } = dive()
  pilot.select('interior')
  pilot.sample(sim, [sight('kraft')], true)
  sim.velocity.z = 0.21
  pilot.sample(sim, [], true, 'kraft')
  pilot.sample(sim, [], false)
  assert.equal(pilot.records.completed.length, 0)
  sim.velocity.z = 0.2
  pilot.sample(sim, [], true, 'rorbu')
  pilot.sample(sim, [], false)
  assert.equal(pilot.records.completed.length, 0)
  sim.position.z += 2
  pilot.sample(sim, [], false, 'rorbu')
  assert.equal(pilot.records.completed.length, 0)
  pilot.sample(sim, [], false)
  assert.deepEqual(pilot.records.completed, ['interior'])
})

test('wildlife photos require two species, enough stand-off distance and good framing', () => {
  const { sim, pilot } = dive()
  pilot.select('wildlife')
  pilot.sample(sim, [sight('seal', 1), sight('octopus', 3, 0.7), sight('kystbas')], true)
  pilot.sample(sim, [sight('octopus', 2.5, 0.6)], true)
  pilot.sample(sim, [sight('octopus')], true)
  assert.deepEqual(pilot.records.skills, ['portrait'])
  assert.equal(pilot.records.completed.length, 0)
  pilot.sample(sim, [sight('seal', 1.5)], true)
  assert.deepEqual(pilot.records.completed, ['wildlife'])
})

test('station keeping measures drift from a fixed point and handles heading wrap', () => {
  const { sim, pilot } = dive()
  sim.controller.attitude.y = (-359 * Math.PI) / 180
  pilot.sample(sim, [], false)
  sim.time = 9
  sim.position.x += 0.75
  pilot.sample(sim, [], false)
  assert.match(pilot.progress('trim', sim), /9.0 s · Drift 0.75 m/)
  sim.time = 10
  sim.position.x += 0.75
  pilot.sample(sim, [], false)
  assert.equal(pilot.records.skills.length, 0)
  sim.time = 20
  sim.controller.attitude.y = (-4 * Math.PI) / 180
  sim.controller.depth += 0.25
  pilot.sample(sim, [], false)
  assert.deepEqual(pilot.records.skills, ['trim'])
  assert.equal(pilot.progress('trim', sim), '')
})

test('a level transect rejects cross-track drift and a deep recovery must be in a single dive', () => {
  const { sim, pilot } = dive()
  sim.current.set(0, 0, 0)
  pilot.sample(sim, [], false)
  sim.position.z -= 20
  sim.position.x += 3.1
  sim.time = 25
  pilot.sample(sim, [], false)
  assert.equal(pilot.records.skills.length, 0)
  sim.position.z -= 20
  pilot.sample(sim, [], false)
  assert.deepEqual(pilot.records.skills, ['line'])
  sim.position.y = -80
  sim.controller.depth = 80
  pilot.sample(sim, [], false)
  pilot.end()
  sim.position.y = sim.controller.depth = 0
  pilot.begin(sim)
  pilot.sample(sim, [], false)
  assert.ok(!pilot.records.skills.includes('deep'))
  sim.position.y = -80
  sim.controller.depth = 80
  pilot.sample(sim, [], false)
  sim.position.y = sim.controller.depth = 0
  pilot.sample(sim, [], false)
  assert.ok(pilot.records.skills.includes('deep'))
})

test('records count piloted frames only and never persist launch positions or courses', () => {
  const { sim, pilot, storage } = dive()
  sim.time = 42
  sim.position.z -= 3
  sim.position.x += 4
  const sorted = [...speciesIds].sort((a, b) => routeCount(a) - routeCount(b))
  pilot.sample(sim, [sight(sorted[0]), sight('humpback'), sight(sorted.at(-1)!)], false)
  pilot.end()
  sim.position.set(123, -8, 200)
  sim.time = 60
  pilot.sample(sim, [], false)
  sim.time = 0
  pilot.begin(sim)
  sim.controller.depth = 8
  pilot.sample(sim, [], false)
  pilot.end()
  const expected = {
    dives: 2,
    deepest: 8,
    longest: 42,
    metres: 5,
    skills: ['passage'],
    completed: [],
    rarest: sorted[0],
  }
  assert.deepEqual(JSON.parse(storage.getItem()), expected)
  assert.deepEqual(createTraining(() => {}, storage).records, expected)
})

test('bad storage values are ignored and unavailable storage leaves exercises usable', () => {
  const sim = new Simulation()
  const pilot = createTraining(() => {}, {
    getItem: () =>
      JSON.stringify({ skills: ['deep', 'deep', 'alien'], completed: true, rarest: 'blucher', longest: -5 }),
    setItem: () => {
      throw new Error('Storage blocked')
    },
  })
  pilot.select('survey')
  assert.match(pilot.instruction(sim), /Launch/)
  pilot.begin(sim)
  assert.equal(pilot.persistent, false)
  assert.deepEqual(pilot.records.skills, ['deep'])
  assert.equal(pilot.records.rarest, undefined)
  assert.equal(pilot.records.longest, 0)
  assert.ok(pilot.instruction(sim).includes('Seabed'))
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
  t.after(() => Reflect.deleteProperty(globalThis, 'document'))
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
