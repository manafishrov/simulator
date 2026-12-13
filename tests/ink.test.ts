import assert from 'node:assert/strict'
import { test } from 'vitest'
import { BoxGeometry, Mesh, MeshBasicMaterial, Scene, SpotLight, Vector3 } from 'three'
import { createInk } from '../src/ink.ts'
import { createWildlife } from '../src/wildlife.ts'

test('each squid limb has independent bend coordinates from its fixed base to its tip', () => {
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const squid = life.animals.find((a) => a.id === 'squid')!
  const { position, uv } = squid.mesh.geometry.attributes
  assert.equal(uv.count, position.count)
  const limbs = Array.from({ length: 10 }, () => new Set<number>())
  for (let i = 0; i < uv.count; i++) {
    const arm = uv.getX(i)
    const reach = uv.getY(i)
    if (arm === 0) assert.equal(reach, 0)
    else limbs[arm - 1].add(reach)
  }
  for (const limb of limbs) {
    assert.equal(Math.min(...limb), 0)
    assert.equal(Math.max(...limb), 1)
    assert(limb.has(0.5))
  }
})

test('only sustained, unobstructed light at close range makes a squid jet backward and release ink', () => {
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const squid = life.animals.find((a) => a.id === 'squid')!
  const lamp = new SpotLight(0xffffff, 32, 10, 0.52)
  const scenery: Mesh[] = []
  const ink = createInk(life.animals, lamp, scenery)
  const position = squid.mesh.position
  const light = (t: number, distance = 4, offset = 0) => {
    life.update(t, new Vector3(squid.x, squid.y, squid.z))
    lamp.position.copy(position)
    lamp.position.z += distance
    lamp.target.position.copy(position)
    lamp.target.position.x += offset
    ink.update(t, t, 0.3)
  }
  light(0, 8)
  light(1.5, 8)
  light(2, 4, 8)
  light(4, 4, 8)
  lamp.intensity = 0
  light(5)
  light(7)
  lamp.intensity = 32
  const wall = new Mesh(new BoxGeometry(8, 8, 0.2), new MeshBasicMaterial())
  wall.geometry.translate(position.x, position.y, position.z + 2)
  wall.geometry.computeBoundingSphere()
  scenery.push(wall)
  light(8)
  light(10)
  scenery.pop()
  light(11)
  light(12)
  light(12.1, 8)
  light(13)
  light(14)
  assert.equal(squid.jets, 0)
  assert.equal(ink.cloud.w, -1)
  light(14.3)
  assert.equal(squid.jets, 1)
  assert.equal(ink.cloud.w, 0)
  const start = position.clone()
  const forward = new Vector3(1, 0, 0).applyQuaternion(squid.mesh.quaternion)
  const eye = lamp.position.clone()
  light(14.3 + 1 / 24)
  assert(position.distanceTo(start) < 0.05, 'instant full-speed reversal on the release frame')
  light(14.8)
  const burst = position.clone().sub(start)
  assert(burst.dot(forward) < -0.5)
  assert(burst.cross(forward).length() < 0.2, 'squid slides sideways through the ink')
  light(15.3)
  assert(position.clone().sub(start).dot(forward) < -1.5)
  assert(ink.masks(eye, start))
  assert(!ink.masks(eye, eye.clone().add(new Vector3(0, 0, 3))))
  const cloud = ink.cloud.clone()
  light(18)
  assert(ink.cloud.x < cloud.x)
  light(27)
  assert.equal(ink.cloud.w, -1)
  assert(!ink.masks(eye, start))
  light(31)
  assert.equal(squid.jets, 1)
  light(60)
  light(62)
  assert.equal(squid.jets, 2)
  ink.reset()
  assert.equal(squid.jets, 0)
  assert.equal(ink.cloud.w, -1)
  light(0)
  assert(Number.isFinite(position.x))
})
