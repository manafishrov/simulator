import assert from 'node:assert/strict'
import { test } from 'vitest'
import { BufferGeometry, Matrix4, MeshBasicMaterial, Scene, Vector3 } from 'three'
import type { Discovery } from '../src/atlas.ts'
import { createClue } from '../src/clues.ts'
import { caveIds, caveProgress, chartPins, targets } from '../src/discoveries.ts'
import { createFeeding } from '../src/feeding.ts'
import { floorAt } from '../src/terrain.ts'
import { createWildlife } from '../src/wildlife.ts'

test('a hunting pass divides the bait ball, which reforms and opens around the pilot', () => {
  const scene = new Scene()
  const material = new MeshBasicMaterial()
  const life = createWildlife(scene, () => material)
  const shape = { near: new BufferGeometry(), far: new BufferGeometry() }
  const feeding = createFeeding(scene, life.animals, shape, material)
  const hunters = life.animals.filter((a) => a.bait)
  assert(hunters.length > 0)
  for (const [index, hunter] of hunters.entries()) {
    const school = feeding.schools[index]
    const center = hunter.bait!
    const eye = center.clone().add(new Vector3(0, 0, 5))
    const pass = ((hunter.z < center.z ? 0 : Math.PI) - hunter.phase) / hunter.speed
    function sample(t: number, camera = eye) {
      life.update(t, camera)
      feeding.update(t, camera)
      assert(school.visible)
      assert.equal(school.geometry, shape.near)
      const m = new Matrix4()
      const pos = new Vector3()
      let gap = Infinity,
        middle = 0
      for (let i = 0; i < school.count; i++) {
        school.getMatrixAt(i, m)
        assert(m.elements.every(Number.isFinite))
        pos.setFromMatrixPosition(m)
        assert(school.boundingSphere!.containsPoint(pos))
        if (Math.abs(pos.z) < 0.55) middle++
        pos.add(center)
        assert(pos.y < -0.5 && pos.y > floorAt(pos.x, pos.z))
        gap = Math.min(gap, pos.distanceTo(camera))
      }
      return { gap, middle }
    }
    assert(sample(pass - 6).middle > school.count / 3)
    assert.equal(sample(pass).middle, 0)
    assert(sample(pass + 6).middle > school.count / 3)
    assert(sample(pass + 6.04, center).gap > 0.95)
    const version = school.instanceMatrix.version
    feeding.update(pass + 7, center.clone().addScalar(60))
    assert(!school.visible)
    assert.equal(school.instanceMatrix.version, version)
  }
})

test('a clue follows one find, updates the course and leaves the chart and log alone', () => {
  const found = new Set<Discovery>()
  const clue = createClue(found, [])
  const first = clue.read({ x: -81, y: -9, z: -61 })
  assert.equal(first.course, '000° · ~15 m · 9 m deep')
  const next = { x: 88, y: -12, z: -76 }
  const moved = clue.read(next)
  assert.equal(moved.text, first.text)
  assert.match(moved.course, /^270°/)
  assert.equal(found.size, 0)
  assert.equal(chartPins(found, new Map()).size, 0)
  clue.reset()
  const reef = clue.read(next)
  assert.match(reef.course, /^090°/)
  assert.notEqual(reef.text, first.text)
  found.add('molasses')
  assert.notEqual(clue.read(next).text, reef.text)
  for (const { id } of targets) found.add(id)
  assert.equal(clue.read(next).course, 'Log complete')
})

test('the pilot arrow turns with the ROV and clears directly above a find or when the log is complete', () => {
  const found = new Set(targets.map(({ id }) => id))
  found.delete('espelho')
  const clue = createClue(found, [])
  const approach = { x: -81, y: -6, z: -61 }
  const ahead = clue.read(approach, 0)
  const turned = clue.read(approach, 90)
  assert.equal(ahead.turn, 0)
  assert.equal(turned.turn, -90)
  assert.equal(turned.course, ahead.course)
  assert.equal(turned.text, ahead.text)
  const above = clue.read({ ...approach, z: -76 }, 90)
  assert.match(above.course, /Close by.*9 m deep/)
  assert.equal(above.turn, undefined)
  found.add('espelho')
  assert.equal(clue.read(approach, 90).turn, undefined)
})

test('wildlife clues guide the pilot to the feeding grounds and face the incoming pass', () => {
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const hunter = life.animals.find((a) => a.bait)!
  const found = new Set(targets.map(({ id }) => id))
  found.delete(hunter.id)
  const clue = createClue(found, [hunter])
  const bait = hunter.bait!
  const eye = bait.clone().add(new Vector3(0, 0, 22))
  life.update((Math.PI / 2 - hunter.phase) / hunter.speed, eye)
  assert.match(clue.read(eye).text, /silver fish/)
  const incoming = clue.read(bait)
  assert.match(incoming.course, /^Face /)
  assert.equal(clue.read(bait, 45).turn, incoming.turn! - 45)
  assert(!found.has(hunter.id))
})

test('the fossil clue routes through the open shaft before turning under the sill', () => {
  const found = new Set(targets.map(({ id }) => id))
  found.delete('fossil')
  const clue = createClue(found, [])
  assert.match(clue.read({ x: 57, z: -8, y: -6 }).course, /^090°/)
  assert.match(clue.read({ x: 76, z: -5, y: -35 }).course, /^270°/)
})

test('a first cave find reveals the local survey and keeps the next clue inside', () => {
  const found = new Set<Discovery>()
  const clue = createClue(found, [])
  const p = { x: 32, y: -12, z: 21 }
  assert.equal(caveProgress(found), 0)
  assert.doesNotMatch(clue.read(p).text, /far wall/)
  found.add('cathedral')
  clue.reset()
  assert.equal(caveProgress(found), 1)
  assert.match(clue.read(p).text, /far wall/)
  for (const id of caveIds) found.add(id)
  assert.equal(caveProgress(found), 13)
  assert.doesNotMatch(clue.read(p).text, /far wall|Log complete/)
})

test('optional cave hints describe the chambers and give an exit bearing after the last find', () => {
  const found = new Set<Discovery>()
  const clue = createClue(found, [])
  clue.read({ x: -81, y: -9, z: -61 })
  const descent = clue.read({ x: 37, y: -41, z: -6 })
  assert.match(descent.text, /columns/)
  assert.match(descent.course, /54 m deep/)
  assert.match(clue.read({ x: 37, y: -54, z: -6 }).course, /58 m deep/)
  found.add('organ')
  assert.match(clue.read({ x: 42, y: -68, z: -23 }).course, /71 m deep/)
  assert.match(clue.read({ x: 49, y: -67, z: 13 }).text, /glowing swarm/)
  found.add('brine')
  const fork = clue.read({ x: 76, y: -62, z: -6 })
  assert.match(fork.text, /southern tunnel/)
  assert.match(fork.course, /68 m deep/)
  assert.match(clue.read({ x: 42, y: -63, z: 8 }).course, /67 m deep/)
  for (const { id } of targets) found.add(id)
  const ascent = clue.read({ x: 65, y: -88, z: -23 })
  assert.match(ascent.course, /82 m deep/)
  assert.match(ascent.text, /back up/)
  assert.match(clue.read({ x: 76, y: -47, z: -6 }).course, /34 m deep/)
  assert.equal(clue.read({ x: 76, y: -34, z: -6 }).course, 'Log complete')
})
