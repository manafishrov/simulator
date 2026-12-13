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

// Tapered fins with a curved leading edge. Stations are distance from
// the spine, chord centre and half-chord, in metres.
function fin(m: Yard, stations: number[][], color: number, horizontal = false, offset = 0) {
  m.skin(
    stations.map(([d, x, r]) => {
      const p = (u: number, v: number): Point => (horizontal ? [x + u, offset + v, d] : [x + u, d, v])
      return [p(r, 0), p(r * 0.32, r * 0.19), p(-r, 0), p(r * 0.32, -r * 0.19)]
    }),
    () => color,
  )
}

function cetacean(orca: boolean) {
  const m = new Yard(),
    coat = orca ? 0x131e26 : 0x738b99
  body(
    m,
    [
      [-1.26, 0, 0.024, 0.025],
      [-1.1, 0, 0.055, 0.042],
      [-0.85, 0.02, 0.1, 0.072],
      [-0.55, 0.025, 0.14, 0.13],
      [-0.2, 0.026, 0.2, 0.18],
      [0.24, 0.02, 0.244, 0.212],
      [0.59, 0.02, 0.232, 0.2],
      [0.85, 0.012, 0.185, 0.161],
      [1, 0.005, 0.125, 0.128],
      [1.06, -0.018, 0.068, 0.091],
      [orca ? 1.1 : 1.26, -0.033, 0.034, 0.055],
      [orca ? 1.11 : 1.28, -0.031, 0.017, 0.025],
    ],
    coat,
    ivory,
  )
  fin(
    m,
    [
      [0.17, -0.1, 0.22],
      [0.29, -0.13, 0.121],
      [0.41, -0.19, 0.064],
      [orca ? 0.75 : 0.51, -0.27, 0.005],
    ],
    coat,
  )
  for (const s of sides) {
    fin(
      m,
      [
        [0, -1.16, 0.071],
        [s * 0.09, -1.18, 0.123],
        [s * 0.28, -1.28, 0.065],
        [s * 0.39, -1.39, 0.003],
      ],
      coat,
      true,
    )
    fin(
      m,
      [
        [s * 0.12, 0.45, 0.136],
        [s * 0.31, 0.32, 0.113],
        [s * 0.48, 0.16, orca ? 0.08 : 0.046],
        [s * 0.54, 0.09, 0.004],
      ],
      coat,
      true,
      -0.117,
    )
  }
  eyes(m, 0.836, 0.006, 0.158, 0.017)
  return m
}

function hammerhead() {
  const m = new Yard()
  body(
    m,
    [
      [-1.18, 0.074, 0.046, 0.037],
      [-0.86, 0.02, 0.082, 0.068],
      [-0.31, 0, 0.152, 0.132],
      [0.27, 0, 0.197, 0.174],
      [0.74, 0, 0.16, 0.148],
      [1.04, 0.01, 0.092, 0.137],
      [1.16, 0.02, 0.052, 0.09],
    ],
    slate,
    ivory,
  )
  for (const s of sides) {
    m.skin(
      [
        [0, 1.07, 0.133],
        [0.16, 1.043, 0.122],
        [0.29, 1.012, 0.117],
        [0.44, 0.953, 0.147],
        [0.49, 0.926, 0.123],
      ].map(([w, x, r]) => [
        [x + r, 0, w * s],
        [x, 0.075, w * s],
        [x - r, 0, w * s],
        [x, -0.047, w * s],
      ]),
      (_, i) => (i < 2 ? slate : ivory),
    )
    fin(
      m,
      [
        [s * 0.08, 0.42, 0.217],
        [s * 0.26, 0.29, 0.127],
        [s * 0.48, 0.07, 0.07],
        [s * 0.64, -0.085, 0.003],
      ],
      slate,
      true,
      -0.092,
    )
    for (let i = 0; i < 5; i++)
      m.rod(
        ink,
        [0.52 + i * 0.043, 0.052, s * (0.158 - i * 0.004)],
        [0.49 + i * 0.043, -0.07, s * (0.153 - i * 0.004)],
        0.006,
      )
  }
  eyes(m, 1.014, 0.012, 0.49, 0.028)
  fin(
    m,
    [
      [0.115, 0.06, 0.245],
      [0.24, 0.012, 0.135],
      [0.42, -0.075, 0.071],
      [0.55, -0.17, 0.003],
    ],
    slate,
  )
  fin(
    m,
    [
      [0.05, -1.12, 0.115],
      [0.24, -1.26, 0.086],
      [0.49, -1.49, 0.038],
      [0.56, -1.57, 0.004],
    ],
    slate,
  )
  fin(
    m,
    [
      [0.06, -1.12, 0.083],
      [-0.097, -1.24, 0.068],
      [-0.195, -1.39, 0.003],
    ],
    slate,
  )
  return m
}

function sunfish() {
  const m = new Yard(),
    gray = 0x849ba1
  body(
    m,
    [
      [-0.67, 0, 0.32, 0.031],
      [-0.54, 0, 0.52, 0.084],
      [-0.27, 0, 0.611, 0.174],
      [0.12, 0, 0.636, 0.209],
      [0.43, 0, 0.53, 0.172],
      [0.68, 0.01, 0.319, 0.12],
      [0.795, 0.015, 0.125, 0.078],
      [0.83, 0, 0.047, 0.053],
    ],
    gray,
    0xc4cdbe,
  )
  for (const s of sides) {
    fin(
      m,
      [
        [s * 0.44, -0.24, 0.274],
        [s * 0.73, -0.3, 0.169],
        [s * 1.13, -0.46, 0.097],
        [s * 1.31, -0.566, 0.01],
      ],
      slate,
    )
    fin(
      m,
      [
        [s * 0.17, 0.175, 0.067],
        [s * 0.29, 0.09, 0.092],
        [s * 0.44, 0.012, 0.032],
      ],
      slate,
      true,
      0.005,
    )
  }
  for (let i = -4; i <= 4; i++)
    m.part(new T.SphereGeometry(1, 10, 6).scale(0.108, 0.097, 0.04), slate, [
      -0.68 + i * i * 0.007,
      i * 0.096,
      0,
    ])
  eyes(m, 0.589, 0.128, 0.136, 0.061)
  m.part(new T.SphereGeometry(1, 10, 6).scale(0.015, 0.028, 0.049), ink, [0.826, 0, 0])
  return m
}

function tuna() {
  const m = new Yard(),
    blue = 0x234d78,
    gold = 0xe3b44d
  body(
    m,
    [
      [-0.91, 0, 0.031, 0.027],
      [-0.63, 0, 0.093, 0.07],
      [-0.31, 0, 0.198, 0.135],
      [0.08, 0, 0.26, 0.165],
      [0.36, 0, 0.235, 0.146],
      [0.62, 0, 0.15, 0.106],
      [0.84, 0, 0.026, 0.041],
    ],
    blue,
    ivory,
  )
  for (const s of sides) {
    fin(
      m,
      [
        [0, -0.88, 0.073],
        [s * 0.13, -0.937, 0.059],
        [s * 0.289, -1.067, 0.028],
        [s * 0.358, -1.14, 0.002],
      ],
      blue,
    )
    fin(
      m,
      [
        [s * 0.108, 0.32, 0.094],
        [s * 0.22, 0.09, 0.074],
        [s * 0.292, -0.14, 0.003],
      ],
      slate,
      true,
      -0.048,
    )
    for (let i = 0; i < 7; i++) {
      const x = -0.37 - 0.069 * i,
        y = 0.173 - 0.019 * i
      m.face([x + 0.044, s * y, 0], [x - 0.041, s * (y + 0.042), 0], [x - 0.023, s * (y - 0.018), 0], gold)
    }
  }
  fin(
    m,
    [
      [0.21, 0.106, 0.166],
      [0.37, 0.021, 0.05],
      [0.412, -0.028, 0.006],
    ],
    slate,
  )
  fin(
    m,
    [
      [0.168, -0.26, 0.083],
      [0.316, -0.381, 0.005],
    ],
    gold,
  )
  eyes(m, 0.59, 0.036, 0.107, 0.032)
  return m
}

function oarfish() {
  const m = new Yard(),
    red = 0xed4934
  const spine = Array.from({ length: 52 }, (_, i) => {
    const t = i / 51
    return [-2.7 + 4.98 * t, 0, 0.017 + 0.182 * Math.sqrt(t), 0.011 + 0.052 * t]
  })
  body(m, [...spine, [2.48, 0, 0.178, 0.081], [2.59, -0.015, 0.094, 0.042]], 0xb9c9d4, ivory)
  for (let i = 1; i < spine.length; i++) {
    const [x, , h] = spine[i - 1],
      [u, , v] = spine[i]
    m.panel([x, h, 0], [u, v, 0], [u, v * 1.42, 0], [x, h * 1.42, 0], red)
  }
  for (let i = 0; i < 5; i++) {
    const x = 2.1 + i * 0.065
    m.rod(red, [x, 0.175, 0], [x - 0.23, 0.57 + i * 0.054, 0], 0.011)
    m.rod(red, [x - 0.23, 0.57 + i * 0.054, 0], [x - 0.54, 0.59 + i * 0.055, 0], 0.008)
  }
  for (const s of sides) m.rod(red, [2.23, -0.13, 0.04 * s], [1.52, -0.62, 0.156 * s], 0.012)
  eyes(m, 2.44, 0.036, 0.079, 0.05)
  return m
}

const species = {
  shark,
  manta,
  turtle,
  squid,
  hammerhead,
  sunfish,
  tuna,
  oarfish,
  dolphin: () => cetacean(false),
  orca: () => cetacean(true),
}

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
  ['shark', -5, -8, -132, 14, 15, 0.082, 1.53, 1.13],
  ['manta', 4, -5.3, 103, 9, 14, 0.098, 0.34, 0.9],
  ['squid', -8, -46, -196, 8, 5, 0.082, 0.18, 1.05],
  ['squid', -5, -41, -51, 8, 6, 0.093, 0.8, 0.84],
  ['orca', -82, -6, 15, 15, 10, 0.135, 0.22, 2.65],
  ['orca', -86, -7.3, 13, 15, 10, 0.135, -0.13, 1.58],
  ['orca', 12, -8, 80, 16, 10, 0.12, 1, 2.46],
  ['dolphin', -127, -5, -94, 13, 10, 0.186, 0.51, 1.08],
  ['dolphin', -129, -3.7, -92, 13, 10, 0.186, 0.17, 0.81],
  ['dolphin', 41, -5, 141, 11, 14, 0.18, 2, 1],
  ['dolphin', 43, -4, 142, 11, 14, 0.18, 1.72, 0.93],
  ['dolphin', -52, -5, -152, 12, 8, 0.21, 0.63, 1.1],
  ['hammerhead', -8, -20, -95, 14, 10, 0.116, 0.87, 1.12],
  ['hammerhead', -7, -18, -92, 14, 10, 0.116, 1.31, 0.95],
  ['hammerhead', -205, -11, 33, 14, 10, 0.097, 0.27, 1.19],
  ['hammerhead', -22, -7, 132, 8, 6, 0.13, -0.42, 1],
  ['sunfish', -65, -6, -65, 8, 5, 0.082, 0.81, 1.13],
  ['sunfish', 12, -6, -120, 6, 5, 0.072, 0.47, 0.95],
  ['sunfish', -42, -9, 68, 9, 8, 0.065, 1.2, 1],
  ['sunfish', 47, -8, -97, 10, 6, 0.073, 2.08, 0.84],
  ['oarfish', -48, -38, 65, 9, 7, 0.065, 0.14, 0.86],
  ['oarfish', 59, -50, 188, 12, 9, 0.053, -0.46, 1.15],
  ['oarfish', -6, -65, -177, 12, 7, 0.061, 1.33, 1],
  ['tuna', -159, -5, 120, 12, 9, 0.22, 0.52, 1.12],
  ['tuna', -158, -6, 122, 12, 9, 0.22, 0.23, 0.94],
  ['tuna', -160, -5, 119, 12, 9, 0.22, 0.1, 0.97],
  ['tuna', -120, -5, 23, 14, 8, 0.2, -0.6, 1.08],
  ['tuna', -119, -6, 22, 14, 8, 0.2, -0.24, 1],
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
