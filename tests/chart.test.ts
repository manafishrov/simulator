import assert from 'node:assert/strict'
import { test } from 'vitest'
import { MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three'
import { chartPins, createLog, loadFinds, loadSightings } from '../src/discoveries.ts'
import { bearing, DiveTrack } from '../src/track.ts'
import { createWildlife } from '../src/wildlife.ts'
import { createWrecks } from '../src/wrecks.ts'
import { WreckContacts } from '../src/contacts.ts'

test('the current track is bounded, follows compass headings and resets at each launch', () => {
  const track = new DiveTrack()
  const p = { x: 3, z: 4 }
  track.begin(p)
  p.x = 6
  p.z = 0
  track.sample(p)
  assert.equal(track.distance, 5)
  assert.deepEqual(bearing(track.points[0], p), { metres: 5, degrees: 37 })
  assert.equal(bearing(p, { x: 3, z: 0 }).degrees, 270)
  for (let i = 1; i <= 20000; i++) track.sample({ x: i, z: 0 })
  assert(track.points.length <= 16384)
  assert.deepEqual(track.points[0], { x: 3, z: 4 })
  track.begin({ x: -100, z: -16 })
  assert.deepEqual(track.points, [{ x: -100, z: -16 }])
  assert.equal(track.distance, 0)
})

test('the map restores only logged places and valid sightings', () => {
  const found = loadFinds({ getItem: () => '["titanic","bloom","orca","tuna","dolphin"]' })
  const sightings = loadSightings(found, {
    getItem: () =>
      JSON.stringify({
        orca: { x: 12, y: -8, z: 43 },
        sunfish: { x: 3, y: -4, z: -12 },
        tuna: { x: 0, y: 4, z: 0 },
        dolphin: { x: null, y: -2, z: 10 },
      }),
  })
  assert.deepEqual([...chartPins(found, sightings).keys()], ['titanic', 'bloom', 'orca'])
  assert.equal(chartPins(new Set(), sightings).size, 0)
  assert.equal(loadSightings(found, { getItem: () => '{bad' }).size, 0)
})

test('a missing wildlife pin can be logged on resighting without awarding a duplicate achievement', () => {
  const scene = new Scene(),
    mat = new MeshBasicMaterial()
  const models = createWrecks(scene, mat, new WreckContacts())
  const wildlife = createWildlife(scene, () => mat)
  const { mesh, x, y, z } = wildlife.animals.find((a) => a.id === 'orca')!
  const camera = new PerspectiveCamera(71, 4 / 3)
  const data = new Map([['manafish.discoveries.v1', '["orca"]']])
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
  }
  const found = loadFinds(storage),
    sightings = loadSightings(found, storage)
  const observe = createLog(models, () => assert.fail('duplicate award'), found, storage, sightings)
  wildlife.update(0, new Vector3(x, y, z))
  const first = { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z }
  camera.position.copy(mesh.position)
  camera.position.z -= 3
  observe(
    camera,
    wildlife.animals.filter((a) => a.mesh === mesh),
  )
  assert.equal(sightings.size, 0)
  camera.lookAt(mesh.position)
  observe(
    camera,
    wildlife.animals.filter((a) => a.mesh === mesh),
  )
  wildlife.update(20, camera.position)
  assert.deepEqual(sightings.get('orca'), first)
  assert.deepEqual(loadSightings(found, storage), sightings)
})
