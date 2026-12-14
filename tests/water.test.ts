import assert from 'node:assert/strict'
import { test } from 'vitest'
import { Vector3, Vector4 } from 'three'
import { WaterColumn } from '../src/water.ts'
import { floorAt } from '../src/terrain.ts'

test('horizontal visibility varies from about ten metres in the channel to eighteen on the clear shelf', () => {
  const sea = new WaterColumn()
  const eye = new Vector3(0, -6, -5)
  const hidden = (range: number) => sea.masks(eye, eye.clone().add(new Vector3(range, 0, 0)))
  sea.sample(eye.x, eye.y, eye.z)
  assert(!hidden(9) && hidden(11))
  eye.set(-81, -9, -76)
  sea.sample(eye.x, eye.y, eye.z)
  assert(!hidden(16) && hidden(19))
  assert(sea.tint.z > sea.tint.y && sea.extinction.z < sea.extinction.y)
  eye.set(-149, -5, 85)
  sea.sample(eye.x, eye.y, eye.z)
  assert(sea.tint.y > sea.tint.z && !hidden(8) && hidden(9))
})

test('deep water absorbs red first and preserves silhouettes against the surface', () => {
  const eye = new Vector3(0, -40, -5)
  const sea = new WaterColumn().sample(eye.x, eye.y, eye.z)
  assert(sea.extinction.x > sea.extinction.z && sea.extinction.z > sea.extinction.y)
  assert(sea.tint.y > sea.tint.z && sea.tint.z > sea.tint.x)
  assert(sea.masks(eye, new Vector3(0, -28, -5)))
  eye.y = -10
  sea.sample(eye.x, eye.y, eye.z)
  assert(sea.masks(eye, new Vector3(13, -10, -5)))
  assert(!sea.masks(eye, new Vector3(0, 3, -5)))
  assert(sea.masks(eye, new Vector3(0, -23, -5)))
  assert(!sea.masks(new Vector3(0, -1, 0), new Vector3(0, 20, 0)))
  sea.sample(0, -5, -5)
  assert.equal(sea.tint.w, 0)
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
    const eye = new Vector3(x, floorAt(x, z) + 1, z)
    assert(!bed.masks(eye, eye.clone().add(new Vector3(3, 0, 0))))
    assert(bed.masks(eye, eye.clone().add(new Vector3(4, 0, 0))))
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

test('ray contrast disappears well before daylight fades to black in deep water', () => {
  const sea = new WaterColumn()
  assert.equal(sea.sample(0, -1, 0).rays, 1)
  assert(sea.sample(0, -8, 0).rays < 0.4)
  assert.equal(sea.sample(0, -12, 0).rays, 0)
  assert(sea.daylight > 0.4)
  assert.equal(sea.sample(-81, -16, -76).rays, 0)
  assert(sea.sample(0, -30, 0).daylight > 0.25)
  assert(sea.sample(0, -40, 0).daylight > 0.1)
  assert(sea.sample(0, -60, 0).daylight < 0.01)
  assert(sea.sample(0, -80, 0).daylight < 0.0001)
  assert(sea.sample(37, -56, -6).daylight < 0.001)
  assert.equal(sea.sample(37, -56, -6).rays, 0)
  assert.equal(sea.sample(0, -1, 0).daylight, 1)
})

test('a dark dive needs a lamp for ordinary sightings while luminous animals remain visible', () => {
  const eye = new Vector3(-6, -60, -40),
    target = eye.clone().setZ(-43)
  const sea = new WaterColumn().sample(eye.x, eye.y, eye.z)
  const lamp = new Vector4(0, 0, -1, 0)
  assert(sea.masks(eye, target, lamp))
  assert(!sea.masks(eye, target))
  lamp.w = 1
  assert(!sea.masks(eye, target, lamp))
  assert(sea.masks(eye, target.setX(-2), lamp))
})
