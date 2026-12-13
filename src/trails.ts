import * as T from 'three'
import type { WreckContacts } from './contacts.ts'
import { caveStructures } from './caverns.ts'
import { ceiling, heightAt, floorAt, randomSequence, surveyLines, wrecks } from './terrain.ts'
import { lifeSupport } from './sites.ts'
import { Yard, type Point } from './yard.ts'

const rope = 0xb0a67c,
  iron = 0x626758,
  orange = 0xff6821,
  yellow = 0xffcb45,
  timber = 0x846047

// Subsurface floats support instruments on a taut line over the drop-off.
// A slight bow in the line takes it past the shoals in the water column.
function mooring(top: Point, bottom: Point) {
  const m = new Yard()
  const line = (t: number): Point => [
    top[0] + (bottom[0] - top[0]) * t + 1.17 * Math.sin(t * Math.PI),
    top[1] + (bottom[1] - top[1]) * t,
    top[2] + (bottom[2] - top[2]) * t - 0.84 * Math.sin(t * Math.PI),
  ]
  const n = Math.ceil((top[1] - bottom[1]) / 3.4)
  for (let i = 0; i < n; i++) {
    const [x, y, z] = line(i / n)
    m.rod(rope, [x, y, z], line((i + 1) / n), 0.032)
    if (i % 3 && i !== 1) continue
    const r = i === 0 ? 0.47 : 0.21
    m.part(new T.SphereGeometry(r, 12, 9), i % 2 ? orange : yellow, [x, y, z], true)
    m.rod(iron, [x, y - 0.11 * r, z], [x, y + 0.11 * r, z], r * 1.018)
    if (i % 6) continue
    for (const s of [-1, 1]) {
      m.rod(iron, [x + s * 0.31, y - 0.72, z], [x + s * 0.31, y - 1.91, z], 0.026)
      m.rod(rope, [x + s * 0.31, y - 0.72, z], [x, y, z], 0.022)
      m.rod(iron, [x, y - 2.16, z], [x + s * 0.31, y - 1.91, z], 0.022)
      m.rod(
        i ? yellow : orange,
        [x + s * 0.14, y - 0.83, z],
        [x + s * 0.14, y - 1.81, z],
        0.12,
        true,
      )
    }
    for (const d of [0.72, 1.91]) m.rod(iron, [x, y - d, z], [x, y - d - 0.057, z], 0.34)
  }
  m.box(iron, ...bottom, 1.33, 0.7, 1.33, true)
  return m
}

// Broken masonry and drowned conifers follow the former village street.
function village() {
  const m = new Yard(),
    rng = randomSequence(421)
  for (const [x, z, height] of [
    [-8, 174, 15.9],
    [1.3, 173.2, 13.7],
    [-11, 170, 17],
    [-14, 164, 13],
    [-10, 159, 12],
    [-4, 156, 14],
    [-9, 152, 10],
    [3, 164, 10],
    [7, 168, 13],
    [6, 174, 17],
    [-14, 173, 10],
  ]) {
    const y = floorAt(x, z),
      h = Math.min(height, -y - 1.5) * (0.75 + height / 68)
    m.part(new T.CylinderGeometry(0.044, 0.37, h, 9), timber, [x, y + h * 0.5, z], true)
    for (let i = 0; i < 29; i++) {
      const t = 0.18 + rng() * 0.8,
        a = i * 2.4 + rng(),
        r = (1 - t) * 2.44 + 0.19
      const branch = (u: number): Point => [
        x + Math.cos(a) * r * u,
        y + t * h + 0.57 * u * u,
        z + Math.sin(a) * r * u,
      ]
      m.rod(timber, branch(0), branch(0.63), 0.072 * (1 - t) + 0.03)
      m.rod(timber, branch(0.63), branch(1), 0.036)
      if (i % 3) {
        const [u, v, w] = branch(0.64)
        m.rod(timber, [u, v, w], [u - 0.46 * Math.sin(a), v + 0.46, w + 0.46 * Math.cos(a)], 0.027)
      }
    }
  }
  for (const [x, z] of [
    [-13, 166],
    [-12, 157],
    [1, 165],
    [3, 159],
  ]) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const u = x + side * 2.03,
          v = z + i * 0.65 - 2.45,
          h = 1.55 + rng() * 1.8
        m.box(0xad9a7d, u, floorAt(u, v) + h * 0.5 - 0.3, v, 0.62, h, 0.67, true)
      }
      for (const k of [-1, 1]) {
        const u = x + side * 1.24,
          v = z + k * 2.45
        m.box(0xb7a89b, u, floorAt(u, v) + 0.8, v, 1.41, 2.5, 0.61, true)
      }
    }
  }
  return m
}

// Broken trees gathered on the collapse cone. Taper both the leaning
// trunks and the forks, with only the heavier limbs resisting the tether.
function drownedWood() {
  const m = new Yard(),
    random = randomSequence(142)
  const limb = (start: T.Vector3, delta: T.Vector3, radius: number, forks: number) => {
    let a = start
    const bend = new T.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(
      delta.length() * 0.16,
    )
    for (let i = 1; i <= 4; i++) {
      const b = start
        .clone()
        .addScaledVector(delta, i / 4)
        .addScaledVector(bend, Math.sin(i * 0.785))
      const axis = b.clone().sub(a)
      const r = radius * (1 - 0.18 * i)
      const shape = new T.CylinderGeometry(r, r + radius * 0.18, axis.length() + r * 0.46, 7)
      shape.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
      )
      m.part(shape, i % 2 ? 0x694632 : 0x644632, a.clone().lerp(b, 0.5).toArray(), r > 0.047)
      if (forks && i > 1) {
        const angle = 2.4 * i + random() * 2
        const branch = new T.Vector3(Math.sin(angle), 0.33 + random(), Math.cos(angle))
          .multiplyScalar(delta.length() * (0.12 + random() * 0.19))
          .addScaledVector(delta, 0.14)
        limb(b, branch, r * 0.54, forks - 1)
      }
      a = b
    }
  }
  for (const [x, z, u, v, w, r] of [
    [81, -5, -3.6, 9.7, -1, 0.32],
    [83, -6, 4.4, 6.6, -2.2, 0.28],
    [85, -3, 1.5, 4.6, 1.8, 0.26],
    [81, -2, -6.7, 4.2, 2.1, 0.25],
    [84, -4, -2.5, 6.4, 2.8, 0.19],
    [82, -4, 4.3, 2.2, -4.5, 0.34],
    [82, -7, -2.5, 3.8, -3.5, 0.18],
    [84, -2, 5.2, 1.7, 1.9, 0.24],
  ])
    limb(new T.Vector3(x, floorAt(x, z) - 0.5, z), new T.Vector3(u, v, w), r, 2)
  return m
}

// Flowstone curtains grow along fractures. Each rib flares into the
// adjacent ones at the roof and on the floor, leaving gaps at eye level.
function organPipes() {
  const m = new Yard(),
    random = randomSequence(600)
  for (const [x, z, dx, dz, n] of [
    [76, 19, 1, 0.23, 13],
    [86, 10, 0.7, 0.62, 9],
    [54, -29, 0.95, -0.23, 14],
    [69, -30, 0.51, 0.85, 8],
    [38, -12, 0.64, 0.75, 7],
    [51, 0, 1, 0.11, 11],
    [70, -10, 0.53, -0.81, 6],
  ]) {
    for (let j = 0; j < n; j++) {
      const u = x + j * dx * 0.69 + random() * 0.31,
        v = z + j * dz * 0.69 + random() * 0.31
      const low = floorAt(u, v),
        high = heightAt(ceiling, u, v)
      if (high - low < 4 || high > -3) continue
      const width = 0.21 + random() * 0.37
      const gap = j % 6 === 0 ? 0 : 0.19 + random() * 0.57
      const divide = (0.34 + random() * 0.3) * (1 - gap)
      for (const side of [-1, 1]) {
        const length = (high - low) * (side === 1 ? divide : 1 - gap - divide)
        const tint = random() < 0.5 ? 0xbda37a : 0xdfc391
        const shape = new T.CylinderGeometry(1, 1, 1, 10, 12, true)
        const p = shape.attributes.position
        for (let i = 0; i < p.count; i++) {
          const t = p.getY(i) + 0.5
          const fluting = 0.87 + 0.14 * Math.sin((i % 11) * 2.513 + 0.64 * t)
          const r =
            width *
            fluting *
            (0.35 + 1.71 * (1 - t) ** 4 + 0.18 * Math.sin(t * 5)) *
            (gap ? 1 - t ** 5 : 1)
          p.setXYZ(i, p.getX(i) * r, side * (t * (length + 0.68) - 0.61), p.getZ(i) * r)
        }
        m.part(shape, tint, [u, side === 1 ? low : high, v], true)
      }
    }
  }
  return m
}

function debris(path: number[][], stone: boolean) {
  const m = new Yard(),
    rng = randomSequence(195)
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1],
      dx = path[i][0] - x,
      dz = path[i][1] - z,
      n = Math.ceil(Math.hypot(dx, dz) * 1.5)
    for (let j = 0; j < n; j++) {
      const u = x + (dx * j) / n + (rng() - 0.5) * 3.1,
        v = z + (dz * j) / n + (rng() - 0.5) * 3.1
      const size = 0.3 + rng() * 0.87
      const shape = stone
        ? new T.BoxGeometry(0.77 * size, 0.53 * size, 1.22 * size)
        : new T.BoxGeometry(0.23 * size, 0.19 * size, 2.32 * size)
      shape.rotateY(Math.atan2(dx, dz) + (rng() - 0.5) * 2.89)
      m.part(shape, stone ? 0xa58a6a : i % 2 ? timber : iron, [u, floorAt(u, v) + 0.024, v], stone)
    }
  }
  return m
}

export function createTrails(
  scene: T.Object3D,
  material: T.Material,
  contacts: WreckContacts,
  mineral = material,
  crystal = mineral,
  paint = mineral,
) {
  const lab = wrecks.find((s) => s.id === 'aquarius')!
  const buoy = lifeSupport(lab.y),
    pipes = organPipes(),
    wood = drownedWood()
  const trails = [
    buoy,
    ...surveyLines.map((line) => {
      const [x, z] = line.base
      return mooring([...line.top], [x, floorAt(x, z), z])
    }),
    village(),
    wood,
    pipes,
    debris(
      [
        [-180, 71],
        [-186, 60],
        [-181, 47],
      ],
      false,
    ),
    debris(
      [
        [-174, 78],
        [-159, 75],
        [-142, 79],
      ],
      false,
    ),
    debris(
      [
        [-166, -12],
        [-157, -5],
        [-149, 2],
      ],
      false,
    ),
    debris(
      [
        [-86, -129],
        [-74, -121],
        [-66, -106],
      ],
      true,
    ),
    debris(
      [
        [-97, -123],
        [-106, -110],
        [-102, -92],
      ],
      true,
    ),
    debris(
      [
        [-91, 135],
        [-74, 125],
        [-64, 124],
      ],
      false,
    ),
    debris(
      [
        [-48, 120],
        [-53, 123],
        [-58, 121],
      ],
      false,
    ),
    debris(
      [
        [126, 38],
        [132, 47],
        [138, 54],
      ],
      true,
    ),
    debris(
      [
        [-15, -198],
        [-16, -201],
        [-18, -204],
      ],
      false,
    ),
    debris(
      [
        [-9, -15],
        [-15, -19],
        [-20, -21],
      ],
      false,
    ),
    debris(
      [
        [-94, -44],
        [-82, -41],
        [-70, -26],
      ],
      false,
    ),
    debris(
      [
        [70, 106],
        [59, 115],
        [45, 117],
      ],
      true,
    ),
    debris(
      [
        [48, 170],
        [44, 178],
        [52, 186],
      ],
      false,
    ),
    debris(
      [
        [-224, -181],
        [-238, -190],
        [-268, -202],
      ],
      false,
    ),
    debris(
      [
        [-199, 46],
        [-213, 51],
        [-226, 59],
      ],
      false,
    ),
    debris(
      [
        [163, 69],
        [174, 65],
        [184, 64],
      ],
      false,
    ),
  ].map((yard) => {
    const shape = yard.finish(contacts, yard === buoy ? { ...lab, y: 0 } : undefined)
    const mesh = new T.Mesh(shape, yard === pipes || yard === wood ? mineral : material)
    mesh.geometry.computeBoundingSphere()
    scene.add(mesh)
    return mesh
  })
  return [...trails, ...caveStructures(scene, contacts, mineral, crystal, paint)]
}
