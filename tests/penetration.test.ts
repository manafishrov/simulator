import { test } from 'vitest'
import assert from 'node:assert/strict'
import { BoxGeometry, Euler, MeshBasicMaterial, Quaternion, Scene, Vector3 } from 'three'
import { WreckContacts } from '../src/contacts.ts'
import { Fairlead } from '../src/fairlead.ts'
import { insideWreck, rooms } from '../src/interiors.ts'
import { Simulation } from '../src/physics.ts'
import { wrecks } from '../src/terrain.ts'
import { createWrecks } from '../src/wrecks.ts'

const sim = new Simulation()
const models = createWrecks(new Scene(), new MeshBasicMaterial(), sim.wrecks)
function world(id: string) {
  const s = wrecks.find((w) => w.id === id)!
  const rotation = new Euler(Math.atan(s.grade), s.yaw, s.list, 'YXZ')
  return (x: number, y: number, z: number) => new Vector3(x, y, z).applyEuler(rotation).add(s)
}

test('the deck and beam span metres, measured in each ship’s own frame', () => {
  for (const s of wrecks.filter((s) => s.length > 100)) {
    const g = models[wrecks.indexOf(s)].geometry.clone().translate(-s.x, -s.y, -s.z)
    g.applyQuaternion(
      new Quaternion().setFromEuler(new Euler(Math.atan(s.grade), s.yaw, s.list, 'YXZ')).invert(),
    )
    g.computeBoundingBox()
    const size = g.boundingBox!.getSize(new Vector3())
    assert(Math.abs(size.z - s.length) < s.length * 0.035, s.name + ' ' + size.z)
    assert(Math.abs(size.x - s.beam) < s.beam * 0.08, s.name + ' ' + size.x)
  }
})

test('every deckhouse admits a level vehicle through its doorway and a side window', () => {
  const p = new Vector3(),
    v = new Vector3(),
    r = new Vector3(0.19, 0.056, 0.185)
  for (const { id, x, y, z, d, w } of rooms) {
    const at = world(id)
    const c = at(x, y + 1.57, z)
    assert.equal(insideWreck(c), id)
    const paneZ = z + (d > 5 ? d / 2 - (1.5 * d) / Math.round(d / 1.13) : 0)
    for (const [start, end] of [
      [c, at(x, y + 1.57, z + d / 2 + 0.48)],
      [at(x, y + 1.57, paneZ), at(x + w / 2 + 0.4, y + 1.57, paneZ)],
    ]) {
      for (let i = 0; i <= 200; i++) {
        const aim = start.clone().lerp(end, i / 200)
        sim.wrecks.collideHull(p.copy(aim), sim.orientation, r, v)
        assert(p.distanceTo(aim) < 1e-5, id + ' ' + z + ' blocked at ' + aim.toArray())
      }
      assert.equal(insideWreck(end), undefined)
    }
  }
})

test('a 20 cm slot passes a level Manafish but stops it when rolled on its side', () => {
  const contacts = new WreckContacts()
  for (const y of [-0.6, 0.6])
    contacts.add(new BoxGeometry(2, 1, 0.1).translate(0, y, 0).toNonIndexed())
  const r = new Vector3(0.19, 0.056, 0.185)
  for (const roll of [0, Math.PI / 2]) {
    const p = new Vector3(0, 0, 0.2),
      q = new Quaternion().setFromEuler(new Euler(0, 0, roll))
    for (let i = 0; i < 50; i++) {
      p.z -= 0.01
      contacts.collideHull(p, q, r, new Vector3())
    }
    assert(roll ? p.z > 0 : p.z < -0.2)
  }
})

test('a tether stays threaded through two windows until the ROV reverses out', () => {
  const at = world('kystbas'),
    lead = new Fairlead()
  const course = [at(0, 4.65, 5), at(0, 4.65, 2.36), at(2.3, 4.65, 2.36), at(2.3, 4.65, 0.55)]
  const nodes = [course[0].clone(), course[0].clone().setY(0)]
  lead.reset(nodes)
  function move(a: Vector3, b: Vector3) {
    for (let i = 1; i <= 80; i++) {
      lead.end.lerpVectors(a, b, i / 80)
      lead.update(nodes, sim.wrecks)
      for (let j = 1; j < lead.path.length; j++)
        assert(
          !sim.wrecks.crosses(lead.path[j - 1], lead.path[j]),
          'through plate ' + j + ' ' + lead.end.toArray(),
        )
    }
  }
  for (let i = 1; i < course.length; i++) move(course[i - 1], course[i])
  assert(lead.threaded)
  assert(lead.length > 4)
  assert(lead.path.length >= 4)
  for (let i = course.length - 1; i > 0; i--) move(course[i], course[i - 1])
  assert.equal(lead.threaded, false)
  assert.equal(lead.length, 0)
  assert.equal(lead.path, nodes)
})

test('both cargo openings lead to the same clear passage inside the bow', () => {
  const at = world('titanic')
  for (const z of [-1, 26]) {
    assert.equal(sim.wrecks.crosses(at(0, 20, z), at(0, 6, z)), false)
    assert.equal(insideWreck(at(0, 6, z)), 'titanic')
  }
  assert(!sim.wrecks.crosses(at(0, 6, -1), at(0, 6, 26)))
  assert(sim.wrecks.crosses(at(0, 20, 11), at(0, 6, 11)))
})

test('under power the tender stays outside the wheelhouse and the line follows the pilot back out', () => {
  const at = world('kystbas'),
    start = at(0, 4.56, 5.5)
  sim.reset(0, start.x, start.z)
  sim.currentSpeed = 0
  sim.stabilized = sim.depthHold = true
  const limit = (x: number) => Math.max(-1, Math.min(1, x))
  const p = sim.position,
    v = sim.velocity
  const anchor = sim.tether.at(-1)!.clone()
  for (const target of [start, at(0, 4.56, 2.4), at(0.62, 4.56, 2.4), at(0, 4.56, 2.4), start]) {
    for (let i = 0; i < 65 * 120 && p.distanceTo(target) > 0.1; i++) {
      sim.step(1 / 120, [
        limit((p.z - target.z) * 1.65 + v.z),
        limit((target.x - p.x) * 1.75 - v.x),
        limit((-target.y - sim.desiredDepth) * 3),
      ])
      if (i % 8 === 0 && sim.tether.length > 97) {
        for (let j = 1; j < sim.tether.length; j++) {
          assert(
            !sim.wrecks.crosses(sim.tether[j - 1], sim.tether[j]),
            'span ' + j + ' at ' + p.toArray(),
          )
        }
      }
    }
    assert(p.distanceTo(target) < 0.11, 'stopped at ' + p.toArray() + ' to ' + target.toArray())
    assert(sim.tether.at(-1)!.equals(anchor))
    if (target !== start) {
      assert.equal(insideWreck(p), 'kystbas')
      assert(sim.tether.length > 97)
    }
  }
  assert.equal(sim.tether.length, 97)
})
