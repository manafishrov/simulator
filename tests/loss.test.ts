import { test } from 'vitest'
import assert from 'node:assert/strict'
import { BoxGeometry, Vector3 } from 'three'
import { createLossCamera, lossFrame, PressureLimit } from '../src/loss.ts'
import { connector, Simulation } from '../src/physics.ts'
import { floorAt, wrecks } from '../src/terrain.ts'

const tick = 1 / 120

test('the northern trough exceeds the practice limit while all wreck sites remain accessible', () => {
  assert(floorAt(-61, -282) < -108)
  for (const site of wrecks) assert(site.y > -100, site.id)
})

test('depth warnings allow a retreat and require four uninterrupted seconds over the limit', () => {
  const pressure = new PressureLimit()
  assert.equal(pressure.update(96, tick), undefined)
  assert.equal(pressure.update(97, tick), 'approach')
  assert.equal(pressure.update(98, tick), undefined)
  assert.equal(pressure.update(100, tick), undefined)
  assert.equal(pressure.update(101, tick), 'ascend')
  for (let i = 0; i < 472; i++) assert.equal(pressure.update(101, tick), undefined)
  assert.equal(pressure.update(99, tick), 'clear')
  assert.equal(pressure.update(100.1, tick), 'ascend')
  for (let i = 1; i < 479; i++) assert.equal(pressure.update(101, tick), undefined)
  assert.equal(pressure.update(101, tick), 'breach')
})

test('each ending cuts on black, holds the outside view, then fades into the menu', () => {
  for (const cause of ['pressure', 'battery'] as const) {
    const cut = cause === 'pressure' ? 1.25 : 0.6
    assert.equal(lossFrame(cause, 0).fade, 0)
    assert.equal(lossFrame(cause, 0.22).flood > 0, cause === 'pressure')
    assert(lossFrame(cause, cut - tick).onboard)
    assert(lossFrame(cause, cut - tick).fade > 0.99)
    assert.equal(lossFrame(cause, cut).fade, 1)
    for (let t = 1; t < 4; t += 0.2) {
      const shot = lossFrame(cause, cut + t)
      assert(!shot.onboard && !shot.done)
      assert.equal(shot.light, 0)
      assert.equal(shot.fade, 0)
    }
    assert(lossFrame(cause, cut + 5).fade > 0)
    assert(lossFrame(cause, cut + 6.2).done)
    assert.equal(lossFrame(cause, cut + 6.2).fade, 1)
  }
})

test('power loss stops motors and retains the tether and contact solver without adding pilot time', () => {
  const depths = []
  for (const flood of [false, true]) {
    const sim = new Simulation()
    sim.reset(0, -61, -282)
    sim.currentSpeed = 0
    for (let i = 0; i < 80; i++) sim.step(tick, [1])
    assert(sim.thrusters.some((r) => Math.abs(r) > 0.1))
    const start = sim.time
    for (let i = 0; i < 720; i++) sim.drift(tick, flood)
    assert.equal(sim.time, start)
    assert(Math.abs(sim.worldTime - start - 6) < 1e-6)
    assert(sim.thrusters.every((r) => Math.abs(r) < 1e-6))
    assert(sim.position.y < -6.25)
    assert(
      sim.tether[0].distanceTo(
        connector.clone().applyQuaternion(sim.orientation).add(sim.position),
      ) < 1e-6,
    )
    depths.push(-sim.position.y)
    sim.reset()
    assert.equal(sim.worldTime, 0)
    assert.equal(sim.position.y, -6)
    assert.equal(sim.velocity.length(), 0)
  }
  assert(depths[1] > depths[0] + 0.7)
})

test('the external camera chooses the open side of a cabin and the sinking hull stops at the deck', () => {
  const sim = new Simulation()
  sim.reset(0, -61, -282)
  sim.currentSpeed = 0
  sim.wrecks.add(new BoxGeometry(0.1, 4, 5).translate(-60.6, -6, -282).toNonIndexed())
  sim.wrecks.add(new BoxGeometry(5, 0.15, 5).translate(-61, -6.6, -282).toNonIndexed())
  const shot = createLossCamera()
  shot.choose(sim)
  for (let i = 0; i < 720; i++) {
    sim.drift(tick, true)
    if (i % 12) continue
    const camera = shot.update(sim, i < 360 ? 4 / 3 : 9 / 16, i / 720)
    assert(!sim.wrecks.crosses(sim.position, camera.position))
    assert(camera.position.distanceTo(sim.position) > 0.42)
    const target = new Vector3().copy(sim.position).sub(camera.position).normalize()
    assert(target.dot(camera.getWorldDirection(new Vector3())) > 0.96)
  }
  assert(sim.position.y > -6.53 && sim.position.y < -6.28)
})
