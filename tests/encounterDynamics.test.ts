import assert from 'node:assert/strict'
import { test } from 'vitest'
import { Mesh, MeshBasicMaterial, Points, Scene, Vector3 } from 'three'
import { midwater } from '../src/driftingGroups.ts'
import { addJellies } from '../src/jellies.ts'
import { Simulation } from '../src/physics.ts'
import { createWildlife, routeCount } from '../src/wildlife.ts'
import { floorAt } from '../src/terrain.ts'
import { obscured } from '../src/visibility.ts'

const scene = new Scene()
const scenery: Mesh[] = []
const mineral = new MeshBasicMaterial()
const life = createWildlife(scene, () => mineral, scenery, mineral)
const sim = new Simulation()

test('slow approaches leave octopuses in the open, a fast approach sends them under cover until the pilot waits', () => {
  assert.equal(scenery.length, routeCount('octopus'))
  for (const { x, y, z, mesh } of life.animals.filter((a) => a.id === 'octopus')) {
    sim.reset()
    sim.position.set(x + 3.3, y + 0.8, z)
    life.update(0, sim.position, sim)
    for (let i = 1; i <= 20; i++) life.update(i * 0.1, sim.position, sim)
    assert(Math.abs(mesh.position.x - x) < 0.2)
    assert(!obscured(sim.position, mesh.position, scenery))
    sim.velocity.x = -0.8
    for (let i = 21; i <= 40; i++) life.update(i * 0.1, sim.position, sim)
    assert(mesh.position.x < x - 0.85)
    sim.velocity.x = 0
    for (let i = 41; i <= 180; i++) life.update(i * 0.1, sim.position, sim)
    assert(Math.abs(mesh.position.x - x) < 0.2)
  }
})

test('only a nearby whale overhead casts a shadow and its audio fades outside the encounter', () => {
  const { x, y, z, mesh } = life.animals.find((a) => a.id === 'humpback')!
  sim.position.set(x, y, z)
  life.update(0, sim.position, sim)
  sim.position.copy(mesh.position)
  sim.position.y -= 5
  life.update(0, sim.position, sim)
  assert(life.shadow > 0.9 && life.whale > 0.95)
  sim.position.y += 7
  life.update(0, sim.position, sim)
  assert.equal(life.shadow, 0)
  sim.position.x += 50
  life.update(0, sim.position, sim)
  assert.equal(life.whale, 0)
})

test('swimmers break patrol, follow the ROV smoothly and reset on a new deployment', () => {
  for (const id of ['seal', 'sixgill', 'dolphin']) {
    const { x, y, z, mesh } = life.animals.find((a) => a.id === id)!
    sim.position.set(x, y, z)
    life.update(0, sim.position)
    const start = mesh.position.clone()
    sim.position.copy(start)
    sim.position.z += 6
    const last = start.clone()
    for (let i = 0; i < 150; i++) {
      life.update(i / 20, sim.position, sim)
      assert(mesh.position.distanceTo(last) < 0.31)
      assert(mesh.quaternion.toArray().every(Number.isFinite))
      assert(mesh.position.y > floorAt(mesh.position.x, mesh.position.z))
      last.copy(mesh.position)
    }
    assert(last.distanceTo(sim.position) < 7, id)
    life.update(0, sim.position, sim)
    assert(start.distanceTo(mesh.position) < 0.001)
  }
})

test('the disturbed plankton wake fades when thrusters stop and is cleared for launch', () => {
  const wake = scene.children.find((m) => m instanceof Points)!
  sim.position.set(10, -20, -3)
  sim.thrusters.fill(0.85)
  life.update(0, sim.position, sim)
  life.update(0.2, sim.position, sim)
  assert(wake.visible)
  sim.thrusters.fill(0)
  life.update(2, sim.position, sim)
  assert(!wake.visible)
  sim.thrusters.fill(0.85)
  life.update(2.2, sim.position, sim)
  assert(wake.visible)
  life.update(2.3, sim.position)
  assert(!wake.visible)
})

test('the open-water blooms drift out of reach and cull as a unit', () => {
  const scene = new Scene()
  const bloom = addJellies(scene, { clock: { value: 0 }, drift: { value: new Vector3() } })
  const eye = new Vector3(-35, -6.8, -117)
  assert(!bloom(-1, eye))
  assert(bloom(0, eye))
  assert(!bloom(120, eye))
  assert(!bloom(120, eye.setScalar(300)))
  assert(scene.children.slice(2).every((m) => !m.visible))
})

test('shelf and channel groups stay above the bed and reappear in the same water on return', () => {
  const scene = new Scene()
  const update = addJellies(scene, { clock: { value: 0 }, drift: { value: new Vector3() } })
  for (const { position: p } of midwater) assert(p.y >= floorAt(p.x, p.z) + 2)
  for (const depth of [9, 25, 38, 50]) {
    const layer = midwater.filter(({ position }) => Math.abs(position.y + depth) < 5)
    assert(layer.some((site) => !site.jellies))
    const site = layer.find((site) => site.jellies)!
    const present = () => scene.children.some((m) => m.visible && m.position.equals(site.position))
    update(0, site.position)
    assert(present())
    update(5, new Vector3(65, -92, -23))
    assert(!present())
    update(10, site.position)
    assert(present())
  }
})
