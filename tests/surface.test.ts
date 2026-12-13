import assert from 'node:assert/strict'
import { test } from 'vitest'
import { Vector3 } from 'three'
import { WetLens } from '../src/lens.ts'
import { Simulation } from '../src/physics.ts'
import { surfaceAt } from '../src/waves.ts'

test('an ascent crosses the waves, bobs at the surface and can dive again', () => {
  for (const stabilized of [false, true]) {
    const sim = new Simulation()
    sim.stabilized = stabilized
    const eye = new Vector3()
    let clear = 0,
      wet = 0
    for (let i = 0; i < 18 * 120; i++) {
      sim.step(1 / 120, [0, 0, -1])
      assert(sim.depth >= 0)
      if (sim.time < 10) continue
      const { x, y, z } = sim.position
      assert(Math.abs(y - surfaceAt(x, z, sim.time)) < 0.15)
      eye.set(0, 0, -0.144).applyQuaternion(sim.orientation).add(sim.position)
      const gap = eye.y - surfaceAt(eye.x, eye.z, sim.time)
      if (gap > 0.01) clear++
      if (gap < -0.01) wet++
    }
    assert(clear > 60 && wet > 60, 'lens must spend time on each side of the surface')
    for (let i = 0; i < 3 * 120; i++) sim.step(1 / 120, [0, 0, 1])
    assert(sim.depth > 1.5)
  }
})

test('water drains on emergence, washes off on return and clears on reset', () => {
  const lens = new WetLens()
  assert.equal(lens.update(0, -6), false)
  assert(lens.update(8, 0.04))
  assert.equal(lens.runoff, 1)
  lens.update(8.1, -0.001)
  assert(lens.inAir)
  const seed = lens.seed
  lens.update(11, 0.07)
  assert(lens.runoff > 0 && lens.runoff < 1)
  const runoff = lens.runoff
  lens.update(11, 0.07)
  assert.equal(lens.runoff, runoff)
  assert.equal(lens.update(15, 0.07), false)
  assert(lens.update(16, -0.1))
  assert.equal(lens.runoff, 0)
  assert.equal(lens.bubbles, 1)
  assert.equal(lens.update(17, -0.2), false)
  assert(lens.update(18, 0.05))
  assert.notEqual(lens.seed, seed)
  assert.equal(lens.update(0, -6), false)
  assert.equal(lens.bubbles, 0)
})
