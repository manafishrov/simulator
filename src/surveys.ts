import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { floorAt, wrecks } from './terrain.ts'
import type { WreckContacts } from './contacts.ts'
import { wetMaterial, type WaterUniforms } from './ocean.ts'

// The survey hulls provide immediate collision and low-detail rendering.
// Replace just the photographed section when both the mesh and its original
// texture arrive. A failed transfer leaves the pilot with the coarse hull.
export function createSurveys(
  scene: T.Group,
  models: T.Mesh[],
  contacts: WreckContacts,
  water: WaterUniforms,
) {
  const loader = new GLTFLoader(),
    textures = new T.TextureLoader()
  const jobs: { key: string; x: number; z: number; load: () => Promise<void> }[] = []
  function schedule(
    key: string,
    x: number,
    z: number,
    mount: (mesh: T.Mesh) => void,
    color?: number,
  ) {
    jobs.push({
      key,
      x,
      z,
      async load() {
        const [model, map] = await Promise.all([
          loader.loadAsync('/surveys/' + key + '.glb'),
          color ? null : textures.loadAsync('/surveys/' + key + '.webp'),
        ])
        const g = (model.scene.children[0] as T.Mesh).geometry
        g.computeVertexNormals()
        const mat = wetMaterial(water, 'survey')
        if (map) {
          map.flipY = false
          map.colorSpace = T.SRGBColorSpace
          mat.map = map
          if (key === 'sund') mat.color.setScalar(2.1)
        } else mat.color.setHex(color!)
        mount(new T.Mesh(g, mat))
      },
    })
  }
  for (const [id, key] of [
    ['sunderland', 'sund'],
    ['thunderhawk', 'th'],
    ['titanic', 'bow'],
    ['kyrenia', 'amph'],
  ] as const) {
    const i = wrecks.findIndex((s) => s.id === id),
      s = wrecks[i],
      host = models[i]
    schedule(
      key,
      s.x,
      s.z,
      (mesh) => {
        const g = mesh.geometry
        if (key === 'amph') g.rotateZ(0.21).translate(1.25, 1.05, 3.36)
        g.applyQuaternion(
          new T.Quaternion().setFromEuler(new T.Euler(0, s.yaw, s.list, 'YXZ')),
        ).translate(s.x, s.y, s.z)
        g.computeBoundingBox()
        g.computeBoundingSphere()
        if (key === 'sund' || key === 'th') {
          host.geometry.setDrawRange(0, host.userData.surveyStart)
        }
        host.add(mesh)
      },
      key === 'bow' ? 0x8c5335 : undefined,
    )
  }

  // Drape the irregular rock apron on the local bathymetry. Its exposed
  // ledges are solid, just like the adjacent ship plates.
  const x = 140,
    z = 61
  schedule('rock', x, z, (mesh) => {
    const g = mesh.geometry,
      p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const u = x + p.getX(i),
        v = z + p.getZ(i)
      const edge = T.MathUtils.smoothstep(Math.hypot(u - x, v - z), 3, 5.4)
      p.setXYZ(i, u, floorAt(u, v) + p.getY(i) - 0.1 - 1.45 * edge, v)
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    contacts.add(g.toNonIndexed())
    scene.add(mesh)
  })
  for (const key of ['star', 'coral']) {
    schedule(
      key,
      98,
      -76,
      (mesh) => {
        const count = key === 'star' ? 9 : 17
        const patch = new T.InstancedMesh(mesh.geometry, mesh.material, count)
        const transform = new T.Object3D()
        for (let i = 0; i < count; i++) {
          const a = 2.4 * i + (key === 'star' ? 0.65 : 0),
            r = 1.6 + Math.sqrt(i) * 0.78
          const x = 98 + Math.sin(a) * r,
            z = -76 + Math.cos(a) * r
          transform.position.set(x, floorAt(x, z) + 0.006, z)
          transform.rotation.set(
            Math.atan2(floorAt(x, z - 0.1) - floorAt(x, z + 0.1), 0.2),
            a,
            Math.atan2(floorAt(x + 0.1, z) - floorAt(x - 0.1, z), 0.2),
            'ZXY',
          )
          transform.scale.setScalar(0.78 + 0.43 * (1 + Math.sin(i * 36)))
          transform.updateMatrix()
          patch.setMatrixAt(i, transform.matrix)
        }
        scene.add(patch)
      },
      key === 'star' ? 0x316cd1 : undefined,
    )
  }
  return (eye: T.Vector3) => {
    for (let i = jobs.length - 1; i >= 0; i--) {
      const job = jobs[i]
      if ((eye.x - job.x) ** 2 + (eye.z - job.z) ** 2 > (job.key === 'bow' ? 110 : 56) ** 2)
        continue
      jobs.splice(i, 1)
      void job.load().catch((error) => console.warn('Survey unavailable', job.key, error))
    }
  }
}
