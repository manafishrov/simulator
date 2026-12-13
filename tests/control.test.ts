import assert from 'node:assert/strict'
import { test } from 'vitest'
import { Quaternion, Vector3 } from 'three'
import { Controller } from '../src/controller.ts'
import { directionVector } from '../src/input.ts'
import { Simulation } from '../src/physics.ts'
import { factoryTuning } from '../src/tuning.ts'

test('a new dive keeps the chosen power limit without changing other vehicles', () => {
  const settings = factoryTuning()
  settings.power.thrustersLimit = 10
  const tuned = new Controller()
  tuned.configure(settings)
  const stock = new Controller()
  for (const controller of [tuned, stock]) {
    controller.reset(6)
    controller.tick([1], false, false, 6, new Quaternion(), new Vector3())
  }
  assert.equal(tuned.motors[0], 1100)
  assert.equal(stock.motors[0], 1300)
  assert.equal(factoryTuning().power.thrustersLimit, 30)
})

test('opposing keys cancel and touch is added before the per-axis limits', () => {
  const keys = new Set([
    'KeyW',
    'KeyS',
    'KeyA',
    'Space',
    'KeyI',
    'KeyL',
    'KeyQ',
    'Digit2',
    'Digit3',
  ])
  const touch = [0.4, 0.25, -0.1, -0.25, 0.15, 0.3]
  assert.deepEqual(directionVector(keys, touch), [0.4, -0.75, -1, 0.75, 1, -0.7, -1, 1])
})

test('stock Pico mixer reports W+D immediately and holds each app command for 1/60 s', () => {
  const sim = new Simulation()
  const diagonal = directionVector(new Set(['KeyW', 'KeyD']), [])
  assert.deepEqual(diagonal, [1, 1, 0, 0, 0, 0, 0, 0])
  sim.step(1 / 120, diagonal)
  assert.equal(sim.workPercent, 25)
  assert.deepEqual([...sim.motors], [1600, 1000, 1000, 1000, 1000, 1000, 400, 1000])
  sim.step(1 / 120, [])
  assert.equal(sim.workPercent, 25)
  sim.step(1 / 120, [])
  assert.equal(sim.workPercent, 0)
  assert.deepEqual([...sim.motors], Array(8).fill(1000))
})

test('the depth regulator adds its own limited correction to manual movement', () => {
  const sim = new Simulation()
  sim.desiredDepth = 6.1
  sim.depthHold = true
  sim.step(1 / 120, [1])
  // 2 * 0.1 m = 0.2. The 30% manual power setting only scales surge.
  assert.deepEqual([...sim.motors], [1300, 1300, 1199, 1199, 1199, 1199, 700, 700])
})

test('invalid directions neutralize the entire command as in PicoControl', () => {
  for (const bad of [NaN, Infinity, -1.01]) {
    const sim = new Simulation()
    sim.step(1 / 120, [1, bad])
    assert.deepEqual([...sim.motors], Array(8).fill(1000))
    assert.equal(sim.workPercent, 0)
  }
})

test('a pending depth survives manual flight and clears when hold is released', () => {
  const sim = new Simulation()
  sim.desiredDepth = 4.5
  for (let i = 0; i < 30; i++) sim.step(1 / 120, [0, 0, 1])
  assert.equal(sim.desiredDepth, 4.5)
  assert.equal(sim.depthHold, false)
  sim.depthHold = true
  sim.step(1 / 120, [])
  assert.equal(sim.desiredDepth, 4.5)
  sim.depthHold = false
  sim.step(1 / 120, [])
  sim.step(1 / 120, [])
  assert(Math.abs(sim.desiredDepth - sim.depth) < 1e-6)
})

test('combined stabilized movement matches the native Pico trace', () => {
  // Native fb8fe7e with cc11455 defaults, 500 level accelerometer samples
  // and a constant NED gyro of [0.15, -0.1, 0.2] rad/s, both holds enabled.
  const controller = new Controller()
  controller.reset(6)
  const inverse = new Quaternion()
  const gyro = new Vector3(-0.1, -0.2, -0.15)
  const input = [0.65, -0.3, 0.25, 0.2, 0.4, -0.15, 0, 0]
  for (let i = 0; i < 120; i++) controller.tick(input, true, true, 6, inverse, gyro)
  const expected = [836, 1581, 1181, 1779, 709, 1307, 1163, 418]
  controller.motors.forEach((value, i) => assert(Math.abs(value - expected[i]) <= 1))
  assert.equal(controller.work, 44)
  assert(Math.abs(controller.targetDepth - 6.125) < 1e-5)
  const target = new Quaternion().setFromEuler(controller.target)
  const native = new Quaternion(0.125361, -0.422663, 0.223311, 0.869352).normalize()
  assert(target.angleTo(native) < 1e-5)
})
