import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Yard, type Point } from './yard.ts'

const slate = 0x354958,
  ivory = 0xe2dfc9,
  ink = 0x0d1a20
const sides = [-1, 1]

function eyes(m: Yard, x: number, y: number, z: number, r: number) {
  for (const s of sides) {
    m.part(new T.SphereGeometry(r, 12, 8), 0xd6b568, [x, y, z * s])
    m.part(new T.SphereGeometry(r * 0.82, 12, 8), ink, [x + r * 0.1, y, (z + r * 0.34) * s])
    m.part(new T.SphereGeometry(r * 0.19, 6, 5), ivory, [x + r * 0.32, y + r * 0.31, (z + r * 1.09) * s])
  }
}

// Sections run from tail to nose along local X. Keep the pale underside
// separate so a pass overhead looks different from a dive alongside.
function body(m: Yard, sections: number[][], back: number, belly: number) {
  m.skin(
    sections.map(([x, y, h, w]) =>
      Array.from({ length: 32 }, (_, i): Point => {
        const a = (i * Math.PI) / 16
        return [x, y + Math.cos(a) * h, Math.sin(a) * w]
      }),
    ),
    (_, i) => (i >= 10 && i <= 21 ? belly : back),
  )
}

function shark() {
  const m = new Yard()
  body(
    m,
    [
      [-3.55, 0.15, 0.14, 0.11],
      [-3, 0.11, 0.22, 0.16],
      [-2.4, 0.04, 0.33, 0.26],
      [-1.6, 0, 0.51, 0.42],
      [-0.6, 0, 0.68, 0.64],
      [0.3, 0.015, 0.77, 0.76],
      [1, 0.02, 0.76, 0.84],
      [1.8, 0, 0.71, 0.89],
      [2.5, -0.02, 0.62, 0.9],
      [3.16, -0.05, 0.46, 0.86],
      [3.55, -0.1, 0.32, 0.79],
      [3.79, -0.16, 0.19, 0.62],
      [3.87, -0.18, 0.091, 0.4],
    ],
    slate,
    ivory,
  )
  m.part(new T.SphereGeometry(1, 20, 10).scale(0.115, 0.114, 0.62), ink, [3.77, -0.18, 0])
  eyes(m, 3.28, -0.06, 0.823, 0.061)
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const x = 1.41 + i * 0.132
      m.rod(ink, [x, 0.34, s * (0.75 + i * 0.009)], [x - 0.092, -0.27, s * (0.833 + i * 0.012)], 0.024)
    }
    m.skin(
      [
        [0.51, 0.93, -0.21, 0.71],
        [1.03, 0.41, -0.32, 0.53],
        [1.61, -0.32, -0.44, 0.31],
        [2.07, -1.16, -0.39, 0.014],
      ].map(([w, x, y, r]) => [
        [x + r, y, w * s],
        [x, y + 0.16 * r, w * s],
        [x - r, y, w * s],
        [x, y - 0.14 * r, w * s],
      ]),
      (_, i) => (i < 2 ? slate : ivory),
    )
    m.face([-1.41, -0.2, s * 0.3], [-2.1, -0.26, s * 0.79], [-1.95, -0.32, s * 0.19], slate)
  }
  for (const [x, y, dx, dy, w] of [
    [0.34, 0.62, -0.96, 1.13, 0.72],
    [-2.38, 0.29, -0.56, 0.45, 0.41],
    [-3.43, 0.12, -1.02, 1.68, 0.47],
    [-3.46, 0.1, -0.82, -1.13, 0.43],
  ]) {
    m.skin(
      [
        [0, 1],
        [0.3, 0.65],
        [0.76, 0.34],
        [1, 0.025],
      ].map(([t, k]) => {
        const a = x + t * dx,
          b = y + t * dy
        return [
          [a + w * k, b, 0],
          [a, b, w * k * 0.23],
          [a - w * k, b, 0],
          [a, b, -w * k * 0.23],
        ]
      }),
      () => slate,
    )
  }
  return m
}

function manta() {
  const m = new Yard()
  body(
    m,
    [
      [-1.37, 0, 0.035, 0.08],
      [-0.81, 0.06, 0.19, 0.43],
      [-0.1, 0.05, 0.3, 0.74],
      [0.64, 0, 0.3, 0.81],
      [1.03, 0, 0.16, 0.67],
    ],
    ink,
    ivory,
  )
  m.part(new T.SphereGeometry(1, 20, 10).scale(0.09, 0.124, 0.5), 0x081115, [1.025, 0, 0])
  for (const s of sides) {
    m.skin(
      [
        [0.45, 0.92, -1.12],
        [0.81, 0.88, -0.98],
        [1.15, 0.71, -0.85],
        [1.51, 0.5, -0.78],
        [1.93, 0.19, -0.72],
        [2.25, -0.14, -0.68],
        [2.62, -0.68, -0.71],
      ].map(([z, front, rear]) => {
        const r = front - rear
        return [
          [front, 0, z * s],
          [front - 0.18 * r, 0.094 * r, z * s],
          [front - 0.54 * r, 0.085 * r, z * s],
          [rear, 0, z * s],
          [front - 0.55 * r, -0.071 * r, z * s],
          [front - 0.14 * r, -0.064 * r, z * s],
        ]
      }),
      (_, j) => (j < 3 ? ink : ivory),
    )
    m.skin(
      [
        [0.72, 0.54, 0, 0.21],
        [1.1, 0.63, -0.02, 0.145],
        [1.4, 0.57, 0.054, 0.076],
        [1.54, 0.44, 0.12, 0.025],
      ].map(([x, z, y, r]) => [
        [x, y + r, z * s],
        [x, y, (z + r) * s],
        [x, y - r, z * s],
        [x, y, (z - r) * s],
      ]),
      (_, j) => (j < 2 ? ink : ivory),
    )
    for (let i = 0; i < 5; i++)
      m.rod(slate, [0.19 + i * 0.113, -0.254, s * 0.23], [0.11 + i * 0.113, -0.19, s * 0.56], 0.021)
  }
  eyes(m, 0.79, 0.035, 0.797, 0.075)
  m.face([-0.56, 0.17, 0], [-1.12, 0.54, 0], [-1.08, 0.06, 0], ink)
  m.rod(ink, [-1, 0, 0], [-3.24, -0.12, 0], 0.022)
  return m
}

function turtle() {
  const m = new Yard(),
    olive = 0x91804a
  body(
    m,
    [
      [-0.68, 0.01, 0.046, 0.04],
      [-0.49, 0.05, 0.134, 0.28],
      [-0.18, 0.09, 0.203, 0.45],
      [0.23, 0.09, 0.211, 0.46],
      [0.48, 0.069, 0.154, 0.33],
      [0.57, 0.013, 0.072, 0.18],
    ],
    0x705531,
    ivory,
  )
  for (const s of sides) {
    m.skin(
      [
        [0.21, 0.4, 0.24],
        [0.47, 0.34, 0.18],
        [0.68, 0.18, 0.15],
        [0.89, -0.02, 0.104],
        [1.02, -0.27, 0.018],
      ].map(([z, x, r]) => [
        [x + r, 0, s * z],
        [x, 0.058, s * z],
        [x - r, 0, s * z],
        [x, -0.042, s * z],
      ]),
      (_, j) => (j < 2 ? olive : ivory),
    )
    m.part(new T.SphereGeometry(1, 10, 6).scale(0.28, 0.059, 0.117).rotateY(s * 0.63), olive, [
      -0.52,
      -0.011,
      s * 0.32,
    ])
  }
  m.rod(olive, [0.43, 0, 0], [0.7, 0.08, 0], 0.119)
  m.part(new T.SphereGeometry(1, 16, 10).scale(0.202, 0.147, 0.157), olive, [0.746, 0.089, 0])
  m.part(new T.SphereGeometry(1, 16, 10).scale(0.161, 0.054, 0.123), ivory, [0.783, 0.023, 0])
  eyes(m, 0.822, 0.124, 0.124, 0.039)
  return m
}

function squid() {
  const m = new Yard(),
    copper = 0xdb603a
  body(
    m,
    [
      [-2.54, 0.07, 0.03, 0.03],
      [-2.14, 0.04, 0.22, 0.26],
      [-1.37, 0, 0.42, 0.43],
      [-0.41, 0, 0.48, 0.48],
      [0.18, 0, 0.44, 0.41],
      [0.23, 0, 0.32, 0.31],
      [0.56, 0, 0.415, 0.44],
      [0.93, 0, 0.28, 0.31],
    ],
    copper,
    0xffae72,
  )
  eyes(m, 0.57, 0.025, 0.348, 0.212)
  for (const s of sides)
    m.panel([-2.52, 0.07, 0], [-2.15, 0, s * 0.46], [-1.7, -0.03, s * 0.78], [-0.91, 0, s * 0.28], copper)
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628,
      length = i < 2 ? 4.46 : 1.6 + 0.52 * Math.sin(i * 4.5)
    const arm: Point[][] = []
    for (let j = 0; j <= 24; j++) {
      const t = j / 24,
        r = 0.24 + 0.37 * Math.sin(t * 2.6) + t * 0.21 * Math.cos(t * 8 + i)
      const w = i < 2 ? 0.033 + 0.07 * Math.exp(-((t - 0.92) ** 2) * 340) : 0.096 * (1 - 0.95 * t)
      arm.push(
        Array.from({ length: 7 }, (_, k) => [
          0.83 + length * t,
          r * Math.sin(a) + w * Math.sin(k * 0.898) - t * t * 0.64,
          r * Math.cos(a) + w * Math.cos(k * 0.898) + 0.19 * t * Math.sin(7 * t + i),
        ]),
      )
    }
    m.skin(arm, (_, k) => (k === 4 ? ivory : copper))
  }
  return m
}

const species = { shark, manta, turtle, squid }
export const speciesIds = Object.keys(species) as Species[]
export type Species = keyof typeof species

// An encounter can recur along several routes, but only the first sighting
// of the species goes in the log.
const routes: [Species, number, number, number, number, number, number, number, number][] = [
  // species, centre, horizontal radii, angular speed, start phase, scale
  ['shark', -8, -5.4, -201, 13, 9, 0.084, -0.18, 1.14],
  ['shark', -192, -13, 20, 11, 8, 0.091, 1.4, 0.89],
  ['manta', 5, -5.7, 164, 6, 8, 0.116, -0.91, 1],
  ['manta', 6, -4.2, 162, 6, 8, 0.116, -0.45, 0.76],
  ['manta', -6, -12, -48, 11, 8, 0.094, 0.56, 1],
  ['turtle', -162, -5.94, 8, 5, 3, 0.125, -0.34, 1.15],
  ['turtle', -1.66, -4.7, -7.1, 2, 1.97, 0.18, 0.28, 1],
  ['shark', -5, -8, -115, 14, 15, 0.082, 1.53, 1.13],
  ['manta', 4, -5.3, 103, 9, 14, 0.098, 0.34, 0.9],
  ['squid', -8, -46, -196, 8, 5, 0.082, 0.18, 1.05],
  ['squid', -5, -41, -51, 8, 6, 0.093, 0.8, 0.84],
]

export function createWildlife(scene: T.Object3D, material: (species: Species) => T.Material) {
  const shapes = new Map<Species, T.Mesh>()
  const animals = routes.map(([id, x, y, z, rx, rz, speed, phase, scale]) => {
    let template = shapes.get(id)
    if (!template) {
      const surface = species[id]().meshGeometry()
      surface.deleteAttribute('normal')
      const geometry = mergeVertices(surface)
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      geometry.boundingSphere!.radius += 1.4
      template = new T.Mesh(geometry, material(id))
      shapes.set(id, template)
    }
    const mesh = template.clone()
    mesh.scale.setScalar(scale)
    scene.add(mesh)
    return { id, mesh, x, y, z, rx, rz, speed, phase }
  })
  function update(t: number, eye: T.Vector3) {
    for (const { mesh, x, y, z, rx, rz, speed, phase } of animals) {
      const a = t * speed + phase,
        h = t * 0.33 + phase
      mesh.position.set(x + rx * Math.sin(a), y + 0.6 * Math.sin(h), z + rz * Math.cos(a))
      mesh.visible = mesh.position.distanceToSquared(eye) < 30 ** 2
      if (!mesh.visible) continue
      mesh.rotation.set(
        0.19 * Math.sin(a + 0.76),
        Math.atan2(rz * Math.sin(a), rx * Math.cos(a)),
        0.14 * Math.cos(h),
        'YZX',
      )
    }
  }
  return { animals, update }
}
