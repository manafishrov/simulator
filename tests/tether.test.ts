import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Mesh, PerspectiveCamera, Scene, Vector3 } from 'three'
import { Simulation } from '../src/physics.ts'
import { createTether } from '../src/tether.ts'

test('the pilot sees the tether when turning toward the anchor, even before loading the exterior', () => {
  const sim = new Simulation()
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  const update = createTether(scene, sim)
  const cable = scene.children[0] as Mesh
  const lens = new Vector3(0, 0, -0.144)
  camera.position.copy(lens).add(sim.position)
  update(camera)
  assert.equal(cable.visible, false)

  sim.stabilized = sim.depthHold = true
  for (let tick = 0; tick < 360; tick++) sim.step(1 / 120, tick < 140 ? [0, 0, 0, 0, -1] : [])
  camera.position.copy(lens).applyQuaternion(sim.orientation).add(sim.position)
  camera.quaternion.copy(sim.orientation)
  update(camera)
  assert(cable.visible)
  const position = cable.geometry.getAttribute('position')
  const ring = new Vector3()
  for (let i = 0; i < 8; i++) ring.add(new Vector3().fromBufferAttribute(position, i))
  assert(ring.divideScalar(8).distanceTo(sim.tether[0]) < 1e-6)
  assert(position.array.every(Number.isFinite))
})
