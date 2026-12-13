import assert from 'node:assert/strict'
import { test } from 'vitest'
import { WaterColumn } from '../src/water.ts'
import { floorAt } from '../src/terrain.ts'

test('each shelf has a different colour and range, leaving the channel, cave and deep water clear', () => {
  const sea = new WaterColumn()
  for (const [x, y, z] of [
    [0, -6, -5],
    [76, -26, -6],
    [-91, -54, -77],
    [57, -88, 192],
  ]) {
    sea.sample(x, y, z)
    assert.equal(sea.tint.w, 0)
    assert.deepEqual(sea.extinction.toArray(), [0.254, 0.135, 0.115])
  }
  sea.sample(-149, -5, 85)
  assert(sea.tint.y > sea.tint.z && sea.extinction.z > 0.2)
  sea.sample(98, -10, -76)
  assert(sea.tint.y > 0.17 && sea.tint.z > 0.18)
  sea.sample(-81, -9, -76)
  assert(sea.tint.z > 0.28 && sea.extinction.z < 0.1)
})

test('silt reduces distant contrast near the bed and thins above the ruins', () => {
  for (const [x, z] of [
    [-91, -127],
    [-6, 166],
  ]) {
    const bed = new WaterColumn().sample(x, floorAt(x, z) + 1, z)
    const top = new WaterColumn().sample(x, -1, z)
    assert(bed.tint.x > bed.tint.y && bed.tint.y > bed.tint.z)
    assert(bed.turbidity > 0.9 && top.turbidity < 0.5)
    assert(Math.exp(-bed.extinction.y * 9) < 0.1)
    assert(Math.exp(-bed.extinction.y * 2) > 0.5)
    assert(bed.extinction.y > top.extinction.y)
  }
})

test('the water blend stays bounded and continuous across fronts', () => {
  const sea = new WaterColumn()
  for (const z of [-127, -76, -8, 85, 151]) {
    let previous = sea.sample(-250, -5, z).extinction.clone()
    for (let x = -249.9; x < 160; x += 0.1) {
      sea.sample(x, -5, z)
      assert(sea.tint.w >= 0 && sea.tint.w <= 1.000001 && sea.tint.toArray().every(Number.isFinite))
      assert(sea.turbidity >= 0 && sea.turbidity <= 1)
      assert(previous.distanceTo(sea.extinction) < 0.01)
      previous.copy(sea.extinction)
    }
  }
})

test('visibility drops continuously through the brine surface and recovers on ascent', () => {
  const sea = new WaterColumn()
  const clear = sea.sample(65, -91, -23).extinction.y
  const boundary = sea.sample(65, -92, -23).extinction.y
  sea.sample(65, -93, -23)
  assert(clear < boundary && boundary < sea.extinction.y)
  assert(sea.turbidity > 0.8 && Math.exp(-sea.extinction.y * 5) < 0.05)
  assert.equal(sea.sample(65, -90, -23).extinction.y, clear)
  assert.equal(sea.sample(-7, -94, -180).turbidity, 0)
})
