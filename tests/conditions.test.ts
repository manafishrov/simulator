import assert from 'node:assert/strict'
import { test } from 'vitest'
import { BoxGeometry, Vector3 } from 'three'
import { Simulation } from '../src/physics.ts'
import { floorAt } from '../src/terrain.ts'
import { createSilt } from '../src/silt.ts'
import { conditions, surfaceAt, waveScale } from '../src/waves.ts'

test('factory full surge raises sediment over a deck, the plume drifts and settles after power comes off', () => {
  const sim = new Simulation(),
    silt = createSilt()
  for (let i = 0; i < 120; i++) sim.step(1 / 120, [1])
  const duty = Math.max(...sim.thrusters)
  assert(duty > 0.29 && duty < 0.31)
  sim.position.set(-17, -15, -208)
  sim.current.set(0.16, 0, 0)
  function wait(t: number) {
    for (let i = 0; i < 30 * t; i++) {
      sim.time += 1 / 30
      silt.update(sim)
    }
  }
  wait(2)
  assert.equal(silt.cloud.w, 0)
  sim.wrecks.add(new BoxGeometry(5, 0.06, 5).translate(-17, -15.25, -208).toNonIndexed())
  wait(2)
  assert(silt.cloud.w > 0.85)
  const x = silt.cloud.x
  const eye = new Vector3(-17, -15, -210)
  assert(silt.masks(eye, new Vector3(-17, -15, -206)))
  assert(!silt.masks(eye, new Vector3(-17, -15, -209.5)))
  sim.thrusters.fill(0)
  wait(1)
  assert(silt.cloud.x > x)
  wait(8)
  assert.equal(silt.cloud.w, 0)
  sim.position.y = floorAt(-17, -208) + 0.22
  sim.thrusters.fill(0.11)
  wait(2)
  assert.equal(silt.cloud.w, 0)
  sim.thrusters.fill(duty)
  wait(2)
  assert(silt.cloud.w > 0.85)
  silt.reset()
  assert.equal(silt.cloud.w, 0)
})

test('wave state changes the actual surface and the vehicle can still dive out of a squall', () => {
  try {
    const day = surfaceAt(12, -19, 3.2)
    for (const [scale] of Object.values(conditions)) {
      waveScale.value = scale
      assert(Math.abs(surfaceAt(12, -19, 3.2) - day * scale) < 1e-9)
    }
    waveScale.value = conditions.squall[0]
    const sim = new Simulation()
    for (let i = 0; i < 18 * 120; i++) sim.step(1 / 120, [0, 0, -1])
    assert(Math.abs(sim.position.y - surfaceAt(sim.position.x, sim.position.z, sim.time)) < 0.18)
    for (let i = 0; i < 4 * 120; i++) sim.step(1 / 120, [0, 0, 1])
    assert(sim.depth > 2)
  } finally {
    waveScale.value = 1
  }
})
