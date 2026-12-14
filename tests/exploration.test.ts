import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  BoxGeometry,
  DoubleSide,
  Euler,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three'
import { bottomAt, inLowerCave, insideBed, traverse, bypass, lowerSpan } from '../src/lowerCave.ts'
import { blocked } from '../src/visibility.ts'
import { createCamera } from '../src/camera.ts'
import { WaterColumn } from '../src/water.ts'
import { collideHeadland } from '../src/contacts.ts'
import { randomDrop, revisitDrop } from '../src/drop.ts'
import { createDestinations } from '../src/destinations.ts'
import { references } from '../src/atlas.ts'
import { caveIds, createLog, landmarks, loadFinds, targets, total } from '../src/discoveries.ts'
import { Simulation } from '../src/physics.ts'
import {
  ceiling,
  crown,
  floorAt,
  heightAt,
  inFootprint,
  randomSequence,
  rocks,
  shelter,
  skylights,
  wrecks,
} from '../src/terrain.ts'
import { createTrails } from '../src/trails.ts'
import { createWildlife, speciesIds } from '../src/wildlife.ts'
import { createWrecks } from '../src/wrecks.ts'

function dive() {
  const sim = new Simulation()
  const models = createWrecks(new Scene(), new MeshBasicMaterial({ side: DoubleSide }), sim.wrecks)
  sim.stabilized = sim.depthHold = true
  const trails = createTrails(new Scene(), new MeshBasicMaterial({ side: DoubleSide }), sim.wrecks)
  return { sim, models, scenery: [...models, ...trails] }
}

test('the launch channel is open water and the eastern cave has a roof and open shafts', () => {
  assert.equal(shelter(0, -6, -10), 0)
  assert.equal(heightAt(ceiling, 0, -10), -Infinity)
  assert(shelter(32, -8, -5) > 0.9)
  assert(floorAt(64, -24) < -20)
  const roof = heightAt(ceiling, 32, -5)
  const p = new Vector3(32, roof, -5),
    velocity = new Vector3(0, 1, 0)
  collideHeadland(p, 0.16, velocity)
  assert(p.y < roof && velocity.y < 1)
  for (const [x, z] of skylights) assert.equal(heightAt(ceiling, x, z), heightAt(crown, x, z))
})

test('the northern, western and southern depths share a continuous channel below 40 m', () => {
  const routes = [
    [
      [-17, -208],
      [12, -158],
      [-22, -104],
      [-6, -55],
      [-55, -24],
      [-75, 23],
    ],
    [
      [-224, 24],
      [-182, 39],
      [-133, 23],
      [-99, 31],
      [-75, 23],
    ],
    [
      [56, 196],
      [46, 142],
      [19, 88],
      [-48, 64],
      [-75, 23],
    ],
  ]
  for (const route of routes) {
    for (let i = 1; i < route.length; i++) {
      const [x, z] = route[i - 1],
        [u, v] = route[i]
      const steps = Math.ceil(Math.hypot(u - x, v - z))
      for (let j = 0; j <= steps; j++) {
        const t = j / steps
        assert(floorAt(x + t * (u - x), z + t * (v - z)) < -40)
      }
    }
  }
})

test('the camera logs each wreck only once when close and pointing at its surface', () => {
  const { models } = dive()
  const camera = new PerspectiveCamera(71, 4 / 3)
  const names: string[] = []
  const observe = createLog(models, (name, count) => assert.equal(names.push(name), count))
  for (const [i, site] of wrecks.entries()) {
    const target = new Vector3(site.x, site.y, site.z)
    const axis = site.id === 'curon' ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0)
    if (site.id === 'curon') target.y += 6
    if (site.id === 'blucher') target.y += 18.6
    if (site.id === 'titanic') target.y += 14
    if (site.id === 'oriskany') target.y += 25.6
    camera.position.copy(target).addScaledVector(axis, 16)
    camera.lookAt(target)
    observe(camera)
    assert.equal(names.length, i, site.id + ' out of range')
    camera.position.addScaledVector(axis, -9)
    camera.position.y = Math.min(-1, camera.position.y)
    camera.rotateY(Math.PI)
    observe(camera)
    assert.equal(names.length, i)
    camera.lookAt(target)
    observe(camera)
    observe(camera)
    assert.equal(names.length, i + 1)
  }
  assert.deepEqual(
    names,
    wrecks.map((s) => s.id),
  )
})

test('a wreck can be framed off centre, but a wall between it and the camera blocks the find', () => {
  const { models } = dive()
  const camera = new PerspectiveCamera(71, 4 / 3)
  const site = wrecks.find((s) => s.id === 'aquarius')!
  camera.position.set(site.x, site.y + 3, site.z + 9)
  camera.rotation.x = 0.31
  const logged: string[] = []
  const observe = createLog(models, (id) => logged.push(id))
  const wall = new Mesh(new BoxGeometry(20, 10, 0.4), new MeshBasicMaterial())
  wall.geometry.translate(site.x, site.y + 3, camera.position.z - 3)
  wall.geometry.computeBoundingSphere()
  observe(camera, [], [...models, wall])
  assert.deepEqual(logged, [])
  observe(camera)
  assert.deepEqual(logged, ['aquarius'])
})

test('a descent onto each wreck stops at the same surface seen by the camera', () => {
  const { sim } = dive()
  for (const site of wrecks) {
    const p = new Vector3(
      site.x,
      site.y + (site.id === 'curon' ? 26 : site.length > 100 ? 34 : 10),
      site.z,
    )
    const velocity = new Vector3(0, -1, 0)
    for (let i = 0; i < 1700 && velocity.y < -0.95; i++) {
      p.y -= 0.02
      sim.wrecks.collide(p, 0.16, velocity)
    }
    const tall = [
      'kystbas',
      'kraft',
      'sunderland',
      'ishpeming',
      'alpena',
      'marine',
      'vents',
    ].includes(site.id)
    if (site.id === 'curon') assert(p.y > site.y + 25, 'the descent must stop at the spire')
    else assert(p.y > site.y + (tall ? 2 : 0.4), site.name)
    assert(velocity.y > -0.95)
  }
})

for (const [name, fork] of Object.entries({
  north: [
    [55, -10, -23],
    [67, -12, -24],
    [81, -9, -5],
  ],
  south: [
    [53, -10, 16],
    [63, -10, 18],
    [81, -9, -5],
  ],
  limestone: [
    [55, -10, -23],
    [64, -12, -26],
    [80, -12, -36],
    [86, -12, -35],
    [94, -12, -34],
  ],
  southernGallery: [
    [53, -10, 16],
    [63, -10, 18],
    [70, -10, 14],
    [84, -10, 15],
    [89, -10, 15],
  ],
})) {
  test('the ' + name + ' passage reaches the far chamber without a reel stop', () => {
    driveRoute([[0, -6, 0], [5, -7, -4.8], [20, -7, -5], [39, -9, -5], ...fork, [104, -10, -9]])
  })
}

test('the outer gullies lead into the cave from three sides', () => {
  driveRoute([
    [68, -6, -56],
    [68, -10, -51],
    [73, -10, -43],
    [79, -11, -36],
    [86, -11, -35],
  ])
  driveRoute([
    [44, -6, 45],
    [47, -9, 39],
    [55, -10, 29],
    [56, -10, 17],
  ])
  driveRoute([
    [130, -6, 2],
    [124, -9, 0],
    [115, -10, -6],
    [104, -10, -9],
  ])
})

function driveRoute(
  [[startX, , startZ], ...route]: number[][],
  sim = dive().sim,
  onArrival?: () => void,
) {
  sim.reset(0, startX, startZ)
  sim.stabilized = sim.depthHold = true
  const limit = (v: number) => Math.max(-1, Math.min(1, v))
  const p = sim.position,
    v = sim.velocity
  for (const [x, y, z] of route) {
    const distance = () => Math.hypot(x - p.x, y - p.y, z - p.z)
    for (let i = 0; i < 48 * 120 && distance() > 0.36; i++) {
      sim.step(1 / 120, [
        limit((p.z - z) * 1.5 + v.z * 0.9),
        limit((x - p.x) * 1.4 - v.x * 0.83),
        limit((-y - sim.desiredDepth) * 3),
      ])
      assert(sim.tension < 20)
    }
    assert(distance() <= 0.36, 'blocked near ' + p.toArray())
    onArrival?.()
  }
}

test('random drops position the hull and its own tender independently of other simulations', () => {
  const sim = new Simulation(),
    second = new Simulation()
  const random = randomSequence(3954)
  for (let i = 0; i < 32; i++) {
    const { x, z } = randomDrop(random)
    sim.reset(120, x, z)
    assert.deepEqual(sim.position.toArray(), [x, -6, z])
    assert(floorAt(x, z) < -6.5)
    sim.step(1 / 120, [])
    second.step(1 / 120, [])
    assert.deepEqual(sim.tether.at(-1)!.toArray(), [x - 5, 0, z + 8])
    assert.deepEqual(second.tether.at(-1)!.toArray(), [-5, 0, 8])
  }
  sim.reset()
  assert.deepEqual(sim.position.toArray(), [0, -6, 0])
})

test('the log stores only unique discovery IDs and restores valid entries after reload', () => {
  const { models } = dive()
  const camera = new PerspectiveCamera(71, 4 / 3)
  let saved = '["unknown","kraft","kraft","canyon","summit"]'
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  }
  const found = loadFinds(storage)
  assert.deepEqual([...found], ['kraft'])
  const observe = createLog(models, () => {}, found, storage)
  for (const site of landmarks) {
    camera.position.set(site.x, 0, site.z)
    observe(camera)
    assert(!found.has(site.id))
    camera.position.y = site.y
    observe(camera)
    assert(found.has(site.id), site.id)
  }
  assert.deepEqual(JSON.parse(saved), [...found])
  const again = createLog(
    models,
    () => assert.fail('duplicate notification'),
    loadFinds(storage),
    storage,
  )
  again(camera)
  assert.equal(total, Object.keys(references).length)
  assert.equal(new Set(targets.map((s) => s.id)).size, total)
  for (const { id } of targets) assert.equal(new URL(references[id][3]).protocol, 'https:')
  assert.equal(loadFinds({ getItem: () => '{broken' }).size, 0)
  assert.equal(
    loadFinds({
      getItem: () => {
        throw Error('blocked')
      },
    }).size,
    0,
  )
})

test('random drops cover shallow shelves across the survey, clear of the cave, rocks and reward sites', () => {
  const random = randomSequence(184)
  const cells = new Set<string>()
  const quadrants = [0, 0, 0, 0]
  const sites = [...landmarks, ...wrecks]
  let nearby = 0
  const { models, scenery } = dive()
  const camera = new PerspectiveCamera(71, 4 / 3)
  const observe = createLog(models, (id) => assert.fail('free discovery at drop: ' + id))
  for (let i = 0; i < 1000; i++) {
    const { x, z } = randomDrop(random)
    assert(Math.hypot((x + 48) / 166, z / 164) <= 1)
    const nearest = Math.min(...sites.map((s) => Math.hypot(s.x - x, s.z - z)))
    assert(nearest < 80)
    if (nearest < 45) nearby++
    cells.add(Math.floor(x / 5) + ',' + Math.floor(z / 5))
    quadrants[Number(x > -48) + 2 * Number(z > 0)]++
    const depth = -floorAt(x, z)
    assert(depth >= 10 && depth <= 18)
    assert(floorAt(x - 2, z + 0.5) >= -17)
    assert(!Number.isFinite(heightAt(crown, x, z)))
    assert(
      rocks.every((r) => r.y + r.ry < -6.5 || Math.hypot((r.x - x) / r.rx, (r.z - z) / r.rz) > 1),
    )
    camera.position.set(x, -6, z)
    observe(camera, [], scenery)
  }
  assert(cells.size > 200)
  assert(quadrants.every((count) => count >= 30))
  assert(nearby > 600)
})

test('a straight descent brings the shelf into the level camera view within ten seconds', () => {
  const sim = new Simulation()
  const water = new WaterColumn()
  const target = new Vector3()
  const view = createCamera()
  const screen = new Vector3()
  const random = randomSequence(7814)
  for (let i = 0; i < 16; i++) {
    const { x, z } = randomDrop(random)
    sim.reset(0, x, z)
    sim.stabilized = true
    let visible = false
    for (let step = 0; step < 1200 && !visible; step++) {
      sim.step(1 / 120, [0, 0, 1])
      if (step % 12) continue
      view.update(sim, 4 / 3, false)
      view.camera.updateMatrixWorld()
      const eye = view.camera.position
      water.sample(eye.x, eye.y, eye.z)
      for (const slope of [-0.55, 0, 0.55]) {
        for (let d = 2; d <= 10; d += 0.5) {
          target.set(eye.x + slope * d, 0, eye.z - d)
          target.y = floorAt(target.x, target.z)
          screen.copy(target).project(view.camera)
          if (Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && !water.masks(eye, target)) {
            visible = true
            break
          }
        }
      }
    }
    assert(visible, 'empty descent at ' + [x, z])
  }
})

test('every logged find has a clear surface approach and a clear tether at handover', () => {
  const { sim } = dive()
  const scene = new Scene(),
    m = new MeshBasicMaterial()
  createDestinations(scene, sim.wrecks, m, m, m, m, m)
  const { animals } = createWildlife(scene, () => m)
  const sightings = new Map()
  const point = new Vector3()
  for (const target of targets) {
    const { id } = target
    assert.equal(revisitDrop(id, new Set(), sightings, animals, sim.wrecks), undefined)
    const drop = revisitDrop(id, new Set([id]), sightings, animals, sim.wrecks)
    assert(drop, id)
    const { x, z } = drop
    if ('x' in target) {
      const offset = Math.hypot(target.x - x, target.z - z)
      assert(offset <= (caveIds.has(id) ? 25 : 16), id)
      if (['titanic', 'blucher', 'oriskany', 'kystbas', 'sunderland', 'ice'].includes(id))
        assert.equal(offset, 0, id)
    }
    assert(floorAt(x, z) < -6.3, id)
    sim.reset(0, x, z, true)
    assert.deepEqual(sim.tether.at(-1)!.toArray(), [x, 0, z], id)
    assert(!sim.wrecks.crosses(point.set(x, 1.5, z), sim.position), id)
    for (const node of sim.tether) {
      point.copy(node)
      collideHeadland(point, 0.006)
      sim.wrecks.collide(point, 0.006)
      assert(point.distanceTo(node) < 0.001, id)
    }
    const start = sim.position.clone()
    sim.step(1 / 120, [])
    assert(sim.position.distanceTo(start) < 0.001, id)
  }
  assert.equal(sightings.size, 0)
  const pin = { x: -60, y: -8, z: -282 }
  sightings.set('orca', pin)
  assert.equal(revisitDrop('orca', new Set(), sightings, animals, sim.wrecks), undefined)
  assert.deepEqual(revisitDrop('orca', new Set(['orca']), sightings, animals, sim.wrecks), {
    x: pin.x,
    z: pin.z,
  })
})

test('the open-water sites are spread out independently of the launch', () => {
  const offshore = wrecks.filter((s) => !Number.isFinite(heightAt(crown, s.x, s.z)))
  assert.equal(offshore.length, 19)
  for (const a of offshore)
    for (const b of offshore) {
      if (a === b || a.length < b.length) continue
      for (const side of [-1, 1])
        for (let z = -b.length / 2; z <= b.length / 2; z += 0.5) {
          const x = (side * b.beam) / 2
          assert(
            !inFootprint(
              a,
              b.x + x * Math.cos(b.yaw) + z * Math.sin(b.yaw),
              b.z - x * Math.sin(b.yaw) + z * Math.cos(b.yaw),
              6,
            ),
            a.id + ' and ' + b.id,
          )
        }
    }
})

test('wildlife has to be visible, close and in front of the camera, and only counts once per species', () => {
  const { models } = dive()
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const camera = new PerspectiveCamera(71, 4 / 3)
  const logged: string[] = []
  let saved = '["kraft"]'
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  }
  const observe = createLog(
    models,
    (id, count) => {
      logged.push(id)
      assert.equal(count, 1 + logged.length)
    },
    loadFinds(storage),
    storage,
  )
  for (const id of speciesIds) {
    const animal = life.animals.find((a) => a.id === id)!
    life.update(0, new Vector3(animal.x, animal.y, animal.z))
    const target = animal.mesh.position
    camera.position.copy(target)
    camera.position.z += 10
    camera.lookAt(target)
    observe(camera, [animal])
    camera.position.z -= 7
    camera.rotateY(Math.PI)
    observe(camera, [animal])
    assert(!logged.includes(id), id)
    camera.lookAt(target)
    observe(camera, [animal])
    observe(camera, [animal])
    assert.equal(logged.filter((s) => s === id).length, 1, id)
  }
  assert.deepEqual(loadFinds(storage), new Set(['kraft', ...speciesIds]))
  const restored = createLog(
    models,
    () => assert.fail('duplicate achievement after reload'),
    loadFinds(storage),
    storage,
  )
  restored(camera, life.animals)
  const hidden = createLog(models, (id) => assert.notEqual(id, 'shark'))
  const shark = life.animals[0]
  shark.mesh.visible = true
  for (const [x, y, z, d] of [
    [-4.6, -7.4, -3.3, 3.6],
    [-6, -6, 166, 3.5],
    [32, -4, -5, 2],
  ]) {
    camera.position.set(x, y, z + d)
    shark.mesh.position.set(x, y, z - d)
    if (x === 32) {
      camera.position.set(x, -1, z)
      shark.mesh.position.set(x, -7, z)
    }
    camera.lookAt(shark.mesh.position)
    hidden(camera, [shark])
  }
})

test('deep cave swimmers clear the rock, can be logged and lead back to a shaft', () => {
  const { sim, models, scenery } = dive()
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const camera = new PerspectiveCamera(71, 4 / 3)
  const found = new Set<keyof typeof references>()
  const sightings = new Map()
  const observe = createLog(models, () => {}, found, undefined, sightings)
  const probe = new Vector3()
  for (const id of ['dragonfish', 'atolla', 'girdle', 'seadevil'] as const) {
    const radius = id === 'girdle' ? 0.73 : id === 'dragonfish' ? 0.32 : 0.2
    for (const a of life.animals) {
      if (a.id !== id || !inLowerCave(a.x, a.y, a.z)) continue
      const centre = new Vector3(a.x, a.y, a.z)
      for (let i = 0; i < 32; i++) {
        life.update((2 * Math.PI * i) / (32 * a.speed), centre)
        const p = a.mesh.position
        assert(!insideBed(p.x, p.y - radius, p.z) && !insideBed(p.x, p.y + radius, p.z), id)
        sim.wrecks.collide(probe.copy(p), radius)
        assert(probe.distanceTo(p) < 0.0001, id)
        if (!found.has(id)) {
          camera.position.copy(centre)
          camera.lookAt(p)
          observe(camera, [a], scenery)
        }
      }
    }
    assert(found.has(id), id)
    const shaft = sightings.get(id).x < 56 ? 'organ' : 'brine'
    const expected = revisitDrop(shaft, new Set([shaft]), sightings, life.animals, sim.wrecks)
    assert(expected)
    assert.deepEqual(revisitDrop(id, found, sightings, life.animals, sim.wrecks), expected)
  }
})

test('animals face along their routes and share a finite mesh per species', () => {
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const heading = new Vector3(),
    delta = new Vector3(),
    centre = new Vector3()
  for (const id of speciesIds) {
    const group = life.animals.filter((a) => a.id === id)
    const geometry = group[0].mesh.geometry
    for (const attribute of ['position', 'normal', 'color'])
      assert(geometry.getAttribute(attribute).array.every(Number.isFinite), id + ' ' + attribute)
    for (const animal of group) {
      const { mesh, x, y, z } = animal
      assert.equal(mesh.geometry, geometry)
      centre.set(x, y, z)
      for (const t of [0, 7, 16, 31, 45]) {
        life.update(t, centre)
        delta.copy(mesh.position)
        heading.set(1, 0, 0).applyQuaternion(mesh.quaternion)
        life.update(t + 0.01, centre)
        delta.subVectors(mesh.position, delta).normalize()
        assert(heading.dot(delta) > 0.999, id + ' swims sideways')
      }
    }
  }
})

test('the tower and the Aquarius buoy cross the waterline, with their foundations below', () => {
  const { models, scenery, sim } = dive()
  const tower = models[wrecks.findIndex((s) => s.id === 'curon')]
  const lab = models[wrecks.findIndex((s) => s.id === 'aquarius')]
  const bounds = (model: Mesh) => {
    model.geometry.computeBoundingBox()
    return model.geometry.boundingBox!
  }
  const surface = scenery.filter((mesh) => bounds(mesh).max.y > 0)
  assert.equal(surface.length, 2)
  assert(surface.includes(tower))
  const buoy = surface.find((mesh) => mesh !== tower)!
  assert(bounds(tower).min.y < -9 && bounds(tower).max.y > 10)
  assert(bounds(lab).max.y < -10 && bounds(buoy).min.y <= bounds(lab).max.y)
  assert(bounds(buoy).max.y > 9)
  const camera = new PerspectiveCamera(71, 4 / 3)
  const found = new Set<keyof typeof references>()
  const observe = createLog(models, () => {}, found)
  const village = wrecks.find((s) => s.id === 'curon')!
  camera.position.set(village.x, 0.08, village.z + 8)
  camera.lookAt(village.x, 3, village.z)
  observe(camera, [], scenery)
  assert.deepEqual([...found], ['curon'])
  for (const mesh of surface) {
    const p = mesh.geometry.boundingSphere!.center.clone().setY(-0.08)
    const v = new Vector3(0, 0, -1)
    p.z += 7
    for (let i = 0; i < 350 && v.z < -0.95; i++) {
      p.z -= 0.02
      sim.wrecks.collide(p, 0.16, v)
    }
    assert(v.z > -0.95, 'a surfaced vehicle must stop at the waterline structure')
  }
})

test('the shelf wrecks sit in the shallows, the deep sites in open water and the fossil under rock', () => {
  for (const s of wrecks) {
    assert(Math.abs(floorAt(s.x, s.z) - s.y - 0.32) < 0.01, s.id)
    if (['ishpeming', 'alpena', 'marine', 'heracleion'].includes(s.id)) assert(s.y > -9, s.id)
    if (['whale', 'vents', 'alvin', 'titanic', 'blucher'].includes(s.id))
      assert(s.y < -70 && !shelter(s.x, s.y, s.z), s.id)
    if (s.id === 'fossil') assert(s.y < -40 && shelter(s.x, s.y, s.z) > 0.9)
  }
})

test('the cloud shaft leads below the stone sill to the fossils and back up to daylight', () => {
  assert(heightAt(ceiling, 65, -5) < -30)
  assert(floorAt(76, -8) < -48)
  driveRoute([
    [76, -6, -8],
    [76, -15, -8],
    [76, -26, -6],
    [76, -35, -5],
    [66, -35, -5],
    [57, -36, -4],
    [57, -43, -4],
    [57, -36, -4],
    [66, -35, -5],
    [76, -35, -5],
    [76, -20, -8],
    [76, -1, -8],
  ])
})

test('the pilot can follow the sandy lanes through both reef discoveries', () => {
  driveRoute([
    [-89, -6, -76],
    [-87, -10, -76],
    [-81, -10, -76],
    [-74, -10, -76],
  ])
  driveRoute([
    [98, -6, -67],
    [98, -14, -69],
    [98, -15, -76],
    [98, -15, -84],
  ])
})

test('deep animals approach quietly and the lure is visible before it earns a sighting', () => {
  const { models } = dive()
  const life = createWildlife(new Scene(), () => new MeshBasicMaterial())
  const shark = life.animals.find((a) => a.id === 'sixgill')!
  const angler = life.animals.find((a) => a.id === 'seadevil')!
  const camera = new PerspectiveCamera(71, 4 / 3)
  const logged: string[] = []
  const observe = createLog(models, (id) => logged.push(id))
  const eye = new Vector3(-17, -6, -208)
  assert.equal(life.update(0, eye), 0)
  assert(!shark.mesh.visible && !angler.mesh.visible)
  eye.copy(shark.mesh.position)
  assert.equal(life.update(0, eye), 1)
  eye.z += 9
  const approach = life.update(0, eye)
  assert(approach > 0 && approach < 1)
  for (const animal of [angler, shark]) {
    camera.position.copy(animal.mesh.position)
    camera.position.z += 6
    camera.lookAt(animal.mesh.position)
    life.update(0, camera.position)
    assert(animal.mesh.visible)
    if (animal.lure) assert(animal.lure.scale.x > 0)
    observe(camera, [animal])
    assert(!logged.includes(animal.id))
    camera.position.z -= 3
    observe(camera, [animal])
    assert(logged.includes(animal.id))
  }
})

test('the stone ceiling separates the lower cave from the upper galleries except at the shafts', () => {
  const p = new Vector3(42, -68, -23)
  const { low, high } = lowerSpan(p.x, p.z)
  assert.equal(bottomAt(p.x, p.y, p.z), low)
  assert(low < p.y && p.y < high)
  const top = floorAt(p.x, p.z)
  assert.equal(bottomAt(p.x, top + 1, p.z), top)
  assert(insideBed(p.x, high + 1, p.z))
  assert(insideBed(p.x, low - 0.1, p.z))
  assert(blocked(p, p.clone().setY(top + 1)))
  for (const x of [37, 76])
    assert(!blocked(new Vector3(x, -35, -6), new Vector3(x, x === 37 ? -54 : -62, -6)))
  const lake = bottomAt(65, -92, -23)
  assert(lake < -97 && lake > -100)
})

test('all cave discoveries can be logged in one dive through both levels and back to daylight', () => {
  const { sim, models, scenery } = dive()
  const camera = new PerspectiveCamera(71, 4 / 3)
  const found = new Set<string>()
  const water = new WaterColumn()
  const observe = createLog(
    models,
    (id) => found.add(id),
    undefined,
    undefined,
    undefined,
    (eye, target) => water.masks(eye, target),
  )
  const acrossLake = (y: number) =>
    sim.wrecks.crosses(new Vector3(59, y, -23), new Vector3(72, y, -23))
  assert(!acrossLake(-78))
  assert(acrossLake(-82))
  assert(!acrossLake(-88))
  assert(floorAt(37, -5) < -40)
  assert(heightAt(ceiling, 48, -5) < -27)
  driveRoute(
    [
      [5, -6, -5],
      [20, -7, -5],
      [37, -10, -5],
      [36, -11, -11],
      [31, -12, -21],
      [31, -16, -29],
      [36, -12, -28],
      [46, -10, -25],
      [55, -10, -23],
      [39, -9, -5],
      [37, -10, -5],
      [37, -11, 4],
      [33, -11, 14],
      [32, -12, 21],
      [42, -11, 19],
      [53, -10, 16],
      [63, -10, 18],
      [70, -10, 14],
      [84, -10, 15],
      [87, -11, 16],
      [89, -10, 15],
      [104, -10, -9],
      [103, -10, -15],
      [100, -11, -21],
      [97, -12, -27],
      [94, -12, -34],
      [86, -12, -35],
      [80, -12, -36],
      [64, -12, -26],
      [67, -12, -24],
      [81, -9, -5],
      [76, -15, -8],
      [76, -26, -6],
      [76, -35, -5],
      [66, -35, -5],
      [57, -36, -4],
      [57, -43, -4],
      [57, -36, -4],
      [48, -35, -5],
      [37, -35, -5],
      ...traverse.slice(0, 9),
      [65, -97.5, -23],
      ...traverse.slice(8),
      [76, -36, -6],
      [76, -47, -6],
      ...bypass.toReversed(),
      [37, -39, -6],
      [37, -23, -5],
      [37, -11, -5],
      [36, -6, -8],
      [36, -1, -8],
    ],
    sim,
    () => {
      camera.position.copy(sim.position)
      camera.lookAt(sim.position.x, sim.position.y - 1, sim.position.z)
      water.sample(sim.position.x, sim.position.y, sim.position.z)
      observe(camera, [], scenery)
    },
  )
  assert.deepEqual(found, caveIds)
})

test('Blücher slopes from the raised stern to the buried bow and has a navigable gap below the deck', () => {
  const { sim, models } = dive()
  const index = wrecks.findIndex((s) => s.id === 'blucher')
  const hull = models[index].geometry
  hull.computeBoundingBox()
  const { min, max } = hull.boundingBox!
  assert(Math.abs(max.y + 60) < 1)
  assert(Math.abs(min.y + 92.9) < 1.5)
  const s = wrecks[index]
  const at = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).applyEuler(new Euler(Math.atan(s.grade), s.yaw, s.list, 'YXZ')).add(s)
  const bow = at(0, 0, 94)
  assert(Math.abs(floorAt(bow.x, bow.z) + 90) < 1)
  const start = at(-14, 3.8, -75)
  driveRoute(
    [
      ...[-6, -22, -38, -54, -69].map((y) => [start.x, y, start.z]),
      start.toArray(),
      at(0, 3.8, -75).toArray(),
      at(14, 3.8, -75).toArray(),
      at(14, 16, -75).toArray(),
    ],
    sim,
  )
})
