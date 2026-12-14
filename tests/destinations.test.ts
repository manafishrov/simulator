import assert from 'node:assert/strict'
import { test } from 'vitest'
import { DoubleSide, MeshBasicMaterial, Raycaster, Scene, Vector3 } from 'three'
import { WreckContacts } from '../src/contacts.ts'
import { cabins, destinationSites, insideCabin } from '../src/destinationSites.ts'
import { createDestinations } from '../src/destinations.ts'
import { floorAt } from '../src/terrain.ts'

const contacts = new WreckContacts()
const mat = new MeshBasicMaterial({ side: DoubleSide })
const models = createDestinations(new Scene(), contacts, mat, mat, mat, mat, mat)

function clearPath(a: number[], b: number[]) {
  const start = new Vector3(...a),
    end = new Vector3(...b)
  const samples = Math.ceil(start.distanceTo(end) / 0.075)
  for (let i = 0; i <= samples; i++) {
    const pos = new Vector3().lerpVectors(start, end, i / samples)
    const after = pos.clone()
    contacts.collide(after, 0.2)
    assert(
      after.distanceTo(pos) < 0.001 && pos.y > floorAt(pos.x, pos.z) + 0.2,
      'obstructed at ' + pos.toArray(),
    )
  }
}

test('each destination is submerged with room to hover at its charted depth', () => {
  assert.deepEqual(new Set(models.map((m) => m.name)), new Set(destinationSites.map((s) => s.id)))
  for (const mesh of models) {
    mesh.geometry.computeBoundingBox()
    assert(mesh.geometry.boundingBox!.max.y < 0, mesh.name)
  }
  for (const { x, y, z, bed, id } of destinationSites) {
    assert(Math.abs(floorAt(x, z) - bed) < 0.25, id)
    clearPath([x, y - 0.3, z], [x, y + 0.3, z])
  }
})

test('a pilot can enter each cabin through the front door and leave through a side window', () => {
  const harbour = destinationSites.find((s) => s.id === 'rorbu')!
  for (const { x, z, yaw } of cabins) {
    const local = (u: number, v: number) =>
      new Vector3(u, 3, v)
        .applyAxisAngle(new Vector3(0, 1, 0), yaw)
        .add(new Vector3(harbour.x + x, harbour.bed, harbour.z + z))
    assert(!insideCabin(local(0, 4)))
    assert(insideCabin(local(0, 0)))
    clearPath(local(0, 5).toArray(), local(0, -4).toArray())
    clearPath(local(-3, 0).toArray(), local(3, 0).toArray())
    const front = (x: number) =>
      new Raycaster(local(x, 4), local(x, 3).sub(local(x, 4)), 0, 1).intersectObjects(models)
    assert.equal(front(0).length, 0)
    assert(front(2).length > 0)
    const wall = local(2, 3.62),
      after = wall.clone()
    contacts.collide(after, 0.2)
    assert(wall.distanceTo(after) > 0.1)
  }
})

test('the ice tunnel has two open portals and a clear route to the surface through its skylight', () => {
  const { x, y, z } = destinationSites.find((s) => s.id === 'ice')!
  clearPath([x, y, z + 32], [x, y, z - 32])
  clearPath([x, y, z], [x, 0, z])
})

test('pilots can follow the channels between basalt columns and derelict hulls', () => {
  for (const { id, x, y, z } of destinationSites) {
    if (id === 'basalt') clearPath([x, y, z + 21], [x, y, z - 20])
    if (id === 'graveyard') clearPath([x, y, z + 22], [x, y, z - 28])
  }
})
