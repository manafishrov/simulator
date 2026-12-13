import * as T from 'three'
import { floorAt, ledges, randomSequence } from './terrain.ts'

// Rounded branches divide into thinner, lighter growing tips. Rings are
// perpendicular to each branch so the silhouettes hold up from below.
function staghorn() {
  const random = randomSequence(184)
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const up = new T.Vector3(0, 1, 0)
  function grow(root: T.Vector3, axis: T.Vector3, length: number, r: number, level: number) {
    const heading = new T.Quaternion().setFromUnitVectors(up, axis)
    const end = root.clone().addScaledVector(axis, length)
    const point = new T.Vector3()
    const profile = level
      ? [
          [0, 1.14, 0.46],
          [1, 0.71, 0.74],
        ]
      : [
          [0, 1, 0.68],
          [0.79, 0.68, 1.16],
          [1, 0.19, 1.81],
        ]
    for (const [h, width, tone] of profile) {
      const base = vertices.length / 3
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4
        point
          .set(Math.sin(a) * r * width, h * length, Math.cos(a) * r * width)
          .applyQuaternion(heading)
          .add(root)
        vertices.push(point.x, point.y, point.z)
        colors.push(tone, tone * (0.74 + 0.27 * h), tone * (0.56 + 0.54 * h))
        const j = base + i,
          k = base + ((i + 1) % 5)
        if (h) indices.push(j - 5, k - 5, j, k - 5, k, j)
      }
    }
    if (!level) return
    for (const side of [-1, 1]) {
      const a = random() * 6.28
      const direction = axis
        .clone()
        .multiplyScalar(0.6)
        .add(new T.Vector3(side * Math.sin(a) * 0.78, 0.48, side * Math.cos(a) * 0.78))
        .normalize()
      grow(end, direction, length * (0.67 + 0.28 * random()), r * 0.73, level - 1)
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4
    grow(
      new T.Vector3(),
      new T.Vector3(Math.sin(a), 0.35 + 0.28 * i, Math.cos(a)).normalize(),
      0.22 + 0.12 * random(),
      0.047,
      2,
    )
  }
  return geometry(vertices, colors, indices)
}

// Thin overlapping shelves with scalloped, cream-coloured margins.
function plates() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let j = 0; j < 4; j++) {
    const a = j * 2.4,
      radius = 0.42 - j * 0.042,
      offset = j ? 0.168 : 0
    for (const [r, h, tone] of [
      [0, 0, 0.28],
      [0.73, 0.083, 0.83],
      [0.95, 0.13, 1],
      [1, 0.14, 1.92],
      [0.98, 0.1, 0.67],
      [0.04, -0.086, 0.26],
    ]) {
      const base = vertices.length / 3
      for (let i = 0; i < 18; i++) {
        const b = (i * Math.PI) / 9,
          curl = Math.sin(5 * b + a) + 0.52 * Math.sin(9 * b - a)
        const d = r * radius * (1 + 0.083 * curl)
        vertices.push(
          offset * Math.sin(a) + Math.sin(b) * d,
          0.099 * j + h + 0.048 * r * curl,
          offset * Math.cos(a) + Math.cos(b) * d,
        )
        colors.push(tone, tone * (0.71 + 0.29 * r), tone * (0.42 + 0.58 * r))
        const k = base + i,
          n = base + ((i + 1) % 18)
        if (r) indices.push(k - 18, k, n, k - 18, n, n - 18)
      }
    }
  }
  return geometry(vertices, colors, indices)
}

function mound() {
  const shape = new T.IcosahedronGeometry(1, 3)
  const p = shape.attributes.position,
    colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const r =
      0.52 +
      0.054 * Math.sin(8 * x + 3 * y) * Math.cos(7 * z - y * 3) +
      0.023 * Math.sin(17 * x - 12 * z)
    p.setXYZ(i, x * r, y * r * 0.88, z * r)
    const shade = 0.61 + 0.47 * y
    colors.push(shade, shade, shade)
  }
  shape.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.count * 2).fill(1), 2))
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.computeVertexNormals()
  return shape
}

function turf() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const random = randomSequence(806)
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const h = 0.1 + 0.22 * random(),
      d = 0.18 * random()
    for (let k = 0; k < 3; k++) {
      const t = k / 2,
        r = d + 0.104 * t * t,
        w = 0.026 * (1 - 0.88 * t * t)
      const i = vertices.length / 3
      for (const s of [-1, 1]) {
        vertices.push(dx * r - dz * w * s, t * h, dz * r + dx * w * s)
        colors.push(0.17 + t, 0.13 + 0.96 * t, 0.09 + 0.88 * t)
      }
      if (k) indices.push(i - 2, i - 1, i, i - 1, i + 1, i)
    }
  }
  return geometry(vertices, colors, indices)
}

function geometry(vertices: number[], colors: number[], indices: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function reefGrowth(
  scene: T.Group,
  coral: T.Material,
  algae: T.Material,
  boulder: T.BufferGeometry,
) {
  const stone = new T.Mesh(boulder, algae)
  const probe = new T.Raycaster()
  const random = randomSequence(37)
  const groups = [
    { shape: staghorn(), palette: [0xd39458, 0xe1b972, 0xd79e89, 0xb390b8] },
    { shape: plates(), palette: [0xd37660, 0x9f5949, 0xe5a365, 0xba667b] },
    { shape: mound(), palette: [0xb0883d, 0x9d994b, 0xc59767, 0x899772] },
    { shape: turf(), palette: [0x69702d, 0x70652d, 0x40602e, 0x772f27, 0x544021] },
  ].map((group) => ({ ...group, poses: [] as T.Matrix4[] }))
  const pose = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3()
  for (const { id, spurs } of ledges) {
    for (const rock of spurs) {
      const { rx, ry, rz, flipped } = rock
      const area = rx * rz + ry * (rx + rz) * 0.5
      const samples = Math.ceil(area * (id === 'molasses' ? 1.57 : id === 'espelho' ? 3.1 : 1.1))
      for (let j = 0; j < samples; j++) {
        const y = 0.09 + 0.91 * random(),
          a = j * 2.4 + random() * 0.4,
          d = Math.sqrt(1 - y * y)
        const x = d * Math.sin(a),
          z = d * Math.cos(a),
          sign = flipped ? -1 : 1
        // Use the triangulated surface. A few centimetres of error on
        // a tall eroded ridge would leave thin branches floating.
        probe.ray.origin.set(sign * x, y, sign * z).multiplyScalar(1.5)
        probe.ray.direction.set(-sign * x, -y, -sign * z)
        const hit = probe.intersectObject(stone, false)[0]
        if (!hit?.face) continue
        const u = rock.x + sign * hit.point.x * rx,
          v = rock.z + sign * hit.point.z * rz,
          h = rock.y + hit.point.y * ry
        if (
          h < floorAt(u, v) + 0.04 ||
          spurs.some(
            (s) =>
              s !== rock &&
              ((u - s.x) / s.rx) ** 2 + ((v - s.z) / s.rz) ** 2 + ((h - s.y) / s.ry) ** 2 < 0.93,
          )
        )
          continue
        const kind = id === 'molasses' && random() < 0.77 ? Math.floor(3 * random()) : 3
        normal
          .set(
            (sign * hit.face.normal.x) / rx,
            hit.face.normal.y / ry,
            (sign * hit.face.normal.z) / rz,
          )
          .normalize()
        pose.position.set(u, h, v).addScaledVector(normal, kind === 3 ? -0.035 : -0.065)
        pose.quaternion.setFromUnitVectors(up, normal.lerp(up, kind === 1 ? 0.8 : 0.53).normalize())
        pose.rotateY(random() * 6.28)
        const scale = kind === 3 ? 0.51 + 0.86 * random() : 0.48 + 0.94 * random()
        pose.scale.set(scale, scale * (0.66 + 0.54 * random()), scale)
        pose.updateMatrix()
        groups[kind].poses.push(pose.matrix.clone())
      }
    }
  }
  const tint = new T.Color()
  return groups.map(({ shape, poses, palette }, i) => {
    const mesh = new T.InstancedMesh(shape, i === 3 ? algae : coral, poses.length)
    poses.forEach((matrix, j) => {
      mesh.setMatrixAt(j, matrix)
      mesh.setColorAt(
        j,
        tint
          .setHex(palette[Math.floor(random() * palette.length)])
          .multiplyScalar(0.68 + 0.55 * random()),
      )
    })
    scene.add(mesh)
    return mesh
  })
}
