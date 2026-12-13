import * as T from 'three'
import type { WreckContacts } from './contacts.ts'
import { floorAt, randomSequence } from './terrain.ts'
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
      m.rod(i ? yellow : orange, [x + s * 0.14, y - 0.83, z], [x + s * 0.14, y - 1.81, z], 0.12, true)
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
  for (const [x, z, h] of [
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
    const y = floorAt(x, z)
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

export function createTrails(scene: T.Object3D, material: T.Material, contacts: WreckContacts) {
  return [
    mooring([-4.4, -3.3, -188.9], [-9.3, floorAt(-9.3, -192), -192]),
    mooring([-2, -7.8, -33], [-3, floorAt(-3, -40), -40]),
    mooring([-147, -1.46, -7], [-147, -5.83, -7]),
    village(),
    debris(
      [
        [-161, 1],
        [-166, -3],
        [-169, -11],
      ],
      false,
    ),
    debris(
      [
        [-159, 5],
        [-153, 1],
        [-151, -4],
      ],
      false,
    ),
    debris(
      [
        [-16, -9],
        [-23, -12],
        [-26, -19],
      ],
      true,
    ),
    debris(
      [
        [-25, -5],
        [-29, 2],
        [-29, 12],
      ],
      true,
    ),
    debris(
      [
        [-3, 161],
        [2, 158],
        [4, 155],
      ],
      false,
    ),
    debris(
      [
        [-14, -197],
        [-16, -201],
        [-18, -204],
      ],
      false,
    ),
    debris(
      [
        [1, -21],
        [0, -25],
        [-2, -28],
      ],
      false,
    ),
  ].map((yard) => {
    const mesh = new T.Mesh(yard.finish(contacts), material)
    mesh.geometry.computeBoundingSphere()
    scene.add(mesh)
    return mesh
  })
}
