import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { reefGrowth } from '../src/reefLife.ts'
import { bottomPatch, seabedLife } from '../src/seabedLife.ts'
import { floorAt, ledges, rockRadius, rocks } from '../src/terrain.ts'

test('bottom animals return to the same patches and sit on clear seabed', () => {
  const species = new Set<string>()
  const p = new Vector3()
  for (const [x, z] of [
    [-7, -7],
    [8, -7],
    [-2, 1],
    [0, 2],
    [1, 1],
    [-7, 5],
    [5, 8],
  ]) {
    const patch = bottomPatch(x, z)
    assert.deepEqual(patch, bottomPatch(x, z))
    for (const { kind, matrix } of patch) {
      species.add(kind)
      assert(matrix.elements.every(Number.isFinite))
      p.setFromMatrixPosition(matrix)
      assert.equal(p.y, floorAt(p.x, p.z))
      assert(!rocks.some((r) => ((p.x - r.x) / r.rx) ** 2 + ((p.z - r.z) / r.rz) ** 2 < 1))
    }
  }
  assert.deepEqual(species, new Set(['star', 'urchin', 'anemone', 'crab']))
})

test('the bottom streams a bounded set of nearby animals and clears them at the surface', () => {
  const scene = new Group()
  const update = seabedLife(scene, () => new MeshBasicMaterial(), { value: 0 })
  const point = new Vector3(),
    matrix = new Matrix4()
  const batches = scene.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh)
  for (const site of ledges) {
    const eye = new Vector3(site.x, floorAt(site.x, site.z) + 1, site.z)
    update(eye)
    for (const mesh of batches) {
      assert(mesh.count <= mesh.instanceMatrix.count)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        assert(point.setFromMatrixPosition(matrix).distanceTo(eye) < 10.001)
      }
    }
  }
  update(new Vector3(98, -18, -76))
  assert(batches.some((m) => m.visible))
  update(new Vector3(98, 0, -76))
  assert(batches.every((m) => !m.visible))
})

test('the coral garden grows on the eroded spurs and the other ledges carry turf', () => {
  const boulder = new IcosahedronGeometry(1, 5)
  const p = boulder.attributes.position,
    point = new Vector3(),
    matrix = new Matrix4()
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i)
    point.multiplyScalar(rockRadius(point.x, point.y, point.z))
    p.setXYZ(i, point.x, point.y, point.z)
  }
  const coral = new MeshBasicMaterial()
  const batches = reefGrowth(new Group(), coral, new MeshBasicMaterial(), boulder)
  const garden = ledges.find((s) => s.id === 'molasses')!
  for (const mesh of batches) {
    assert(mesh.count > 0)
    for (const attr of Object.values(mesh.geometry.attributes))
      assert(attr.array.every(Number.isFinite))
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      assert(matrix.elements.every(Number.isFinite))
      point.setFromMatrixPosition(matrix)
      if (mesh.material === coral)
        assert(
          garden.spurs.some(
            (r) =>
              ((point.x - r.x) / r.rx) ** 2 +
                ((point.y - r.y) / r.ry) ** 2 +
                ((point.z - r.z) / r.rz) ** 2 <
              1,
          ),
        )
    }
  }
})
