import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createRelics } from '../src/discoveries.ts'
import { Simulation } from '../src/physics.ts'
import { floorAt, meridian, relics } from '../src/terrain.ts'

test('the default current allows a level run through the tunnel and ring into the deep basin', () => {
  const sim = new Simulation()
  sim.stabilized = sim.depthHold = true
  let passedRing = false
  for (let i = 0; i < 33 * 120; i++) {
    sim.step(1 / 120, [1])
    const { x, y, z } = sim.position
    // The cable brushes the intersection of the roof and the west wall
    // when the ROV is about 32 m from the launch point.
    assert(sim.tension < 20, `tension spike at ${sim.time} s`)
    assert(Math.abs(sim.pitch) < 5 && Math.abs(sim.roll) < 5)
    if (!passedRing && z <= meridian.z) {
      assert(Math.hypot(x - meridian.x, y - meridian.y) < meridian.radius - meridian.tube)
      assert(floorAt(x, z) < -13)
      passedRing = true
    }
  }
  assert(passedRing)
  assert(sim.position.z < -34)
})

test('each discovery needs a close onboard sighting and only counts once', () => {
  const camera = new PerspectiveCamera(71, 16 / 9)
  const discoveries: string[] = []
  const update = createRelics(new Scene(), (name, count) => {
    discoveries.push(name)
    assert.equal(count, discoveries.length)
  })
  for (const [i, site] of relics.entries()) {
    const target = new Vector3(site.x, site.y + .22, site.z)
    camera.position.copy(target)
    camera.position.z += 3
    camera.lookAt(target)
    assert.equal(update(1, camera, true), i)
    camera.position.z -= 1
    camera.rotateY(Math.PI)
    assert.equal(update(2, camera, true), i)
    camera.lookAt(target)
    camera.rotateX(.48)
    assert.equal(update(3, camera, true), i, 'a glimpse at the bottom edge should not count')
    camera.lookAt(target)
    assert.equal(update(3, camera, false), i)
    assert.equal(update(4, camera, true), i + 1)
    assert.equal(update(5, camera, true), i + 1)
  }
  assert.deepEqual(discoveries, relics.map(site => site.name))
})

test('all three sites can be visited in a single tethered dive', () => {
  const sim = new Simulation()
  sim.stabilized = sim.depthHold = true
  const camera = new PerspectiveCamera(71, 16 / 9)
  const observe = createRelics(new Scene(), () => {})
  const limit = (v: number) => Math.max(-1, Math.min(1, v))
  // Steer with surge, sway and heave only, keeping the camera facing forward.
  const route = [
    [-3.3, -7.2, -11.3], [-1, -7, -16], [-1, -12, -19], [3, -13, -19.35],
    [-1, -10, -20], [-1, -10, -26], [-6.9, -12.6, -29.1],
  ]
  let count = 0
  for (const [x, y, z] of route) {
    const p = sim.position, v = sim.velocity
    for (let tick = 0; tick < 120 * 18; tick++) {
      sim.step(1 / 120, [
        limit((p.z - z) * 1.5 + v.z * .9),
        limit((x - p.x) * 1.4 - v.x * .83),
        limit((-y - sim.desiredDepth) * 3),
      ])
      if (tick % 6 === 0) {
        camera.position.set(0, 0, -.129).applyQuaternion(sim.orientation).add(p)
        camera.quaternion.copy(sim.orientation)
        count = observe(sim.time, camera, true)
      }
      if (Math.hypot(x - p.x, y - p.y, z - p.z) < .27) break
    }
  }
  assert.equal(count, 3)
})
