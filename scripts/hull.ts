import { Box3, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function measureHull(bytes: Uint8Array) {
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(bytes).buffer, '')
  scene.updateMatrixWorld()
  const bounds = new Box3().setFromObject(scene, true)
  const cell = 0.002
  const [nx, ny, nz] = bounds.getSize(new Vector3()).divideScalar(cell).ceil().toArray()
  const grid = new Uint8Array(nx * ny * nz)
  const origin = bounds
    .getCenter(new Vector3())
    .addScaledVector(new Vector3(nx - 1, ny - 1, nz - 1), -cell / 2)
  const at = (x: number, y: number, z: number) => x + nx * (z + nz * y)
  const tube = new Box3().setFromObject(scene.getObjectByName('internals_acrylic')!, true)
  const center = tube.getCenter(new Vector3())
  const radius = (tube.max.x - tube.min.x) / 2
  for (let z = 0; z < nz; z++) {
    const depth = origin.z + cell * z
    if (depth < tube.min.z || depth > tube.max.z) continue
    for (let x = 0; x < nx; x++)
      for (let y = 0; y < ny; y++) {
        if (
          (origin.x + x * cell - center.x) ** 2 + (origin.y + y * cell - center.y) ** 2 <=
          radius ** 2
        )
          grid[at(x, y, z)] = 1
      }
  }
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return
    const {
      index,
      attributes: { position },
    } = node.geometry
    const columns = new Map<number, number[]>()
    function vertex(v: Vector3, i: number) {
      v.fromBufferAttribute(position, index ? index.getX(i) : i)
        .applyMatrix4(node.matrixWorld)
        .sub(origin)
        .divideScalar(cell)
    }
    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3()
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      vertex(a, i)
      vertex(b, i + 1)
      vertex(c, i + 2)
      const right = Math.max(a.x, b.x, c.x),
        bottom = Math.max(a.z, b.z, c.z)
      const left = Math.ceil(Math.min(a.x, b.x, c.x)),
        top = Math.ceil(Math.min(a.z, b.z, c.z))
      b.sub(a)
      c.sub(a)
      const det = b.x * c.z - b.z * c.x
      if (Math.abs(det) < 1e-10) continue
      for (let z = top; z <= bottom; z++)
        for (let x = left; x <= right; x++) {
          const u = ((x - a.x) * c.z - (z - a.z) * c.x) / det
          const v = ((z - a.z) * b.x - (x - a.x) * b.z) / det
          if (u < 0 || v < 0 || u + v > 1) continue
          const key = x + nx * z
          const hits = columns.get(key) ?? []
          hits.push(a.y + b.y * u + c.y * v)
          columns.set(key, hits)
        }
    }
    for (const [key, hits] of columns) {
      hits.sort((a, b) => a - b)
      for (let k = 1; k < hits.length; k += 2)
        for (let y = Math.ceil(hits[k - 1]); y <= hits[k]; y++) grid[key + nx * nz * y] = 1
    }
  })
  const planes = [new Set<number>(), new Set<number>(), new Set<number>()]
  const inertia = new Vector3()
  const dm = 1000 * cell ** 3
  let mass = 0
  const com = new Vector3(0, -0.001, 0.002)
  for (let x = 0; x < nx; x++)
    for (let z = 0; z < nz; z++)
      for (let y = 0; y < ny; y++) {
        if (!grid[at(x, y, z)]) continue
        const a = origin.x + x * cell - com.x,
          b = origin.y + y * cell - com.y,
          c = origin.z + z * cell - com.z
        mass += dm
        inertia.x += dm * (b * b + c * c)
        inertia.y += dm * (a * a + c * c)
        inertia.z += dm * (a * a + b * b)
        planes[0].add(y + ny * z)
        planes[1].add(z + nz * x)
        planes[2].add(x + nx * y)
      }
  const sections = planes.map((points, i) => {
    const j = (i + 1) % 3,
      k = (i + 2) % 3
    const stride = [nx, ny, nz][j]
    let u = 0,
      v = 0,
      uu = 0,
      vv = 0
    for (const p of points) {
      const a = origin.getComponent(j) + (p % stride) * cell
      const b = origin.getComponent(k) + Math.floor(p / stride) * cell
      u += a
      v += b
      uu += a * a
      vv += b * b
    }
    const n = points.size
    return {
      area: n * cell ** 2,
      u: u / n,
      v: v / n,
      ru: Math.sqrt(uu / n - (u / n) ** 2),
      rv: Math.sqrt(vv / n - (v / n) ** 2),
    }
  })
  const thrusters = [
    'front_left_horizontal',
    'front_right_horizontal',
    'front_left_vertical',
    'front_right_vertical',
    'rear_left_vertical',
    'rear_right_vertical',
    'rear_left_horizontal',
    'rear_right_horizontal',
  ].map((id) => {
    const rotor = scene.getObjectByName('thruster_' + id + '_rotor')!
    return {
      position: rotor.getWorldPosition(new Vector3()).toArray(),
      axis: new Vector3(0, 1, 0).transformDirection(rotor.matrixWorld).toArray(),
    }
  })
  return (
    JSON.stringify(
      { mass, com: com.toArray(), inertia: inertia.toArray(), sections, thrusters },
      (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v),
      2,
    ) + '\n'
  )
}
