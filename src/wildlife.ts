import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { crownJelly, ribbonJelly } from './midwater.ts'
import { createEncounters } from './encounters.ts'
import { floorAt } from './terrain.ts'
import type { Simulation } from './physics.ts'
import { Yard, type Point } from './yard.ts'

const slate = 0x354958,
  ivory = 0xe2dfc9,
  ink = 0x0d1a20
const sides = [-1, 1]

function eyes(m: Yard, x: number, y: number, z: number, r: number) {
  for (const s of sides) {
    m.part(new T.SphereGeometry(r, 16, 10), 0x876e45, [x, y, z * s])
    m.part(new T.SphereGeometry(r * 0.87, 16, 10), 0x030b10, [x + r * 0.1, y, (z + r * 0.34) * s])
    m.part(new T.SphereGeometry(r * 0.115, 6, 5), ivory, [
      x + r * 0.32,
      y + r * 0.31,
      (z + r * 1.15) * s,
    ])
  }
}

function curved(rows: number[][], steps = 3) {
  const result = [rows[0]]
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 2] ?? rows[i - 1],
      b = rows[i - 1],
      c = rows[i],
      d = rows[i + 1] ?? c
    for (let j = 1; j < steps; j++) {
      const t = j / steps
      result.push(
        b.map((value, k) => {
          const slope = c[k] - value
          const tangent = (diff: number) => slope * T.MathUtils.clamp(diff / (2 * slope), 0, 1.7)
          if (!slope) return value
          return (
            value +
            slope * t * t * (3 - 2 * t) +
            t * (1 - t) * ((1 - t) * tangent(c[k] - a[k]) - t * tangent(d[k] - value))
          )
        }),
      )
    }
    result.push(c)
  }
  return result
}

function body(m: Yard, sections: number[][], back: number, belly: number) {
  const spine = sections.length > 32 ? sections : curved(sections)
  const start = m.vertices.length
  m.skin(
    spine.map(([x, y, h, w]) =>
      Array.from({ length: 32 }, (_, i): Point => {
        const a = (i * Math.PI) / 16
        return [x, y + Math.cos(a) * h, Math.sin(a) * w]
      }),
    ),
    () => back,
  )
  const rings = new Map(spine.map((s) => [s[0], s]))
  const dark = new T.Color(back),
    light = new T.Color(belly),
    paint = new T.Color()
  for (let i = start; i < m.vertices.length; i += 3) {
    const [x, y, h] = rings.get(m.vertices[i])!
    const v = (m.vertices[i + 1] - y) / h
    const edge = -0.39 + 0.05 * Math.sin(x * 5)
    const shade = T.MathUtils.smoothstep(edge - v, -0.22, 0.22)
    paint
      .copy(dark)
      .multiplyScalar(1.05 - 0.24 * v)
      .lerp(light, shade)
      .toArray(m.colors, i)
  }
  return spine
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
      m.rod(
        ink,
        [x, 0.34, s * (0.75 + i * 0.009)],
        [x - 0.092, -0.27, s * (0.833 + i * 0.012)],
        0.024,
      )
    }
    fin(
      m,
      [
        [0.51 * s, 0.93, 0.71],
        [1.03 * s, 0.41, 0.53],
        [1.61 * s, -0.32, 0.31],
        [2.07 * s, -1.16, 0.014],
      ],
      slate,
      true,
      -0.27,
      -0.1,
    )
    m.face([-1.41, -0.2, s * 0.3], [-2.1, -0.26, s * 0.79], [-1.95, -0.32, s * 0.19], slate)
  }
  for (const [x, y, dx, dy, w] of [
    [0.34, 0.62, -0.96, 1.13, 0.72],
    [-2.38, 0.29, -0.56, 0.45, 0.41],
    [-3.43, 0.12, -1.02, 1.68, 0.47],
    [-3.46, 0.1, -0.82, -1.13, 0.43],
  ]) {
    fin(
      m,
      [
        [0, 1],
        [0.3, 0.65],
        [0.76, 0.34],
        [1, 0.025],
      ].map(([t, k]) => [y + t * dy, x + t * dx, w * k]),
      slate,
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
      curved([
        [0.45, 0.92, -1.12],
        [0.81, 0.88, -0.98],
        [1.15, 0.71, -0.85],
        [1.51, 0.5, -0.78],
        [1.93, 0.19, -0.72],
        [2.25, -0.14, -0.68],
        [2.62, -0.68, -0.71],
      ]).map(([z, front, rear]) => {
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
    fin(
      m,
      [
        [s * 0.21, 0.4, 0.24],
        [s * 0.47, 0.34, 0.18],
        [s * 0.68, 0.18, 0.15],
        [s * 0.89, -0.02, 0.104],
        [s * 1.02, -0.27, 0.018],
      ],
      olive,
      true,
      0,
      -0.087,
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
  eyes(m, 0.822, 0.124, 0.124, 0.031)
  for (const s of sides) {
    m.part(new T.SphereGeometry(1, 8, 6).scale(0.012, 0.007, 0.007), ink, [0.929, 0.119, s * 0.038])
    m.rod(ink, [0.836, 0.054, s * 0.134], [0.935, 0.064, s * 0.051], 0.004)
  }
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
    fin(
      m,
      [
        [0.04 * s, -1.77, 0.76],
        [0.35 * s, -1.75, 0.51],
        [0.61 * s, -1.69, 0.27],
        [0.74 * s, -1.64, 0.018],
      ],
      copper,
      true,
      0.033,
      -0.09,
    )
  const root = 0.83
  const uv = Array.from({ length: (m.vertices.length / 3) * 2 }, () => 0)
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
          root + length * t,
          r * Math.sin(a) + w * Math.sin(a + k * 0.898) - t * t * 0.64,
          r * Math.cos(a) + w * Math.cos(a + k * 0.898) + 0.19 * t * Math.sin(7 * t + i),
        ]),
      )
    }
    const start = m.vertices.length
    m.skin(arm, (_, k) => (k === 3 ? 0xffb188 : copper))
    for (let v = start; v < m.vertices.length; v += 3)
      uv.push(i + 1, (m.vertices[v] - root) / length)
    for (let j = i < 2 ? 20 : 3; j < 24; j++) {
      const r = i < 2 ? 0.026 : 0.025 * (1 - j / 28)
      for (const k of [3, 4]) {
        const [x, y, z] = arm[j][k]
        const first = m.vertices.length
        m.part(new T.IcosahedronGeometry(r, 0), 0xf6d7af, [x, y, z])
        for (let v = first; v < m.vertices.length; v += 3) uv.push(i + 1, j / 24)
      }
    }
  }
  return {
    meshGeometry() {
      return m.meshGeometry().setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    },
  }
}

function fin(
  m: Yard,
  stations: number[][],
  color: number,
  horizontal = false,
  offset = 0,
  sweep = 0,
) {
  m.skin(
    curved(stations).map(([d, x, r]) => {
      const p = (u: number, v: number): Point =>
        horizontal ? [x + u, offset + sweep * Math.abs(d) + v, d] : [x + u, d, v]
      return Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5
        return p(r * Math.cos(a), r * 0.18 * Math.sin(a) * (1 + 0.4 * Math.cos(a)))
      })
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
      ...(orca
        ? [
            [0.947, 0.006, 0.157, 0.137],
            [1.034, -0.016, 0.112, 0.101],
            [1.098, -0.045, 0.058, 0.062],
            [1.112, -0.042, 0.017, 0.019],
          ]
        : [
            [0.95, 0.014, 0.159, 0.138],
            [1.015, 0.016, 0.121, 0.111],
            [1.052, -0.003, 0.078, 0.093],
            [1.078, -0.041, 0.049, 0.071],
            [1.196, -0.037, 0.04, 0.061],
            [1.26, -0.033, 0.034, 0.055],
            [1.282, -0.033, 0.009, 0.017],
          ]),
    ],
    coat,
    ivory,
  )
  fin(
    m,
    [
      [0.17, -0.1, 0.22],
      [0.29, -0.13, 0.121],
      [0.375, -0.151, orca ? 0.112 : 0.077],
      [orca ? 0.64 : 0.467, orca ? -0.195 : -0.218, orca ? 0.054 : 0.046],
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
      -0.058,
      orca ? -0.42 : -0.34,
    )
  }
  eyes(m, 0.836, 0.006, 0.157, 0.012)
  const mouth = orca
    ? [
        [0.84, -0.034, 0.157],
        [0.95, -0.056, 0.124],
        [1.043, -0.061, 0.089],
        [1.107, -0.05, 0.037],
      ]
    : [
        [0.857, -0.042, 0.153],
        [0.958, -0.067, 0.119],
        [1.055, -0.062, 0.078],
        [1.15, -0.048, 0.064],
        [1.257, -0.04, 0.054],
        [1.28, -0.038, 0.017],
      ]
  for (const side of sides) {
    for (let i = 1; i < mouth.length; i++) {
      const [x, y, z] = mouth[i - 1],
        [u, v, w] = mouth[i]
      m.rod(ink, [x, y, z * side], [u, v, w * side], 0.0036)
    }
  }
  m.part(new T.SphereGeometry(1, 12, 6).scale(0.016, 0.005, 0.036), ink, [0.61, 0.251, 0])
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
      curved([
        [0, 1.036, 0.132],
        [0.067, 1.061, 0.143],
        [0.17, 1.033, 0.129],
        [0.22, 1.027, 0.144],
        [0.318, 0.996, 0.134],
        [0.418, 0.95, 0.159],
        [0.471, 0.925, 0.145],
        [0.496, 0.93, 0.09],
      ]).map(([w, x, r]) =>
        Array.from({ length: 16 }, (_, i): Point => {
          const a = (i * Math.PI) / 8
          return [x + r * Math.cos(a), 0.013 + 0.057 * Math.sin(a) * (1 - 0.31 * w), w * s]
        }),
      ),
      (_, i) => (i < 8 ? slate : ivory),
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
      -0.053,
      -0.21,
    )
    for (let i = 0; i < 5; i++)
      m.rod(
        ink,
        [0.52 + i * 0.043, 0.052, s * (0.158 - i * 0.004)],
        [0.49 + i * 0.043, -0.07, s * (0.153 - i * 0.004)],
        0.006,
      )
  }
  eyes(m, 0.966, 0.012, 0.494, 0.019)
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
      m.face(
        [x + 0.044, s * y, 0],
        [x - 0.041, s * (y + 0.042), 0],
        [x - 0.023, s * (y - 0.018), 0],
        gold,
      )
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
    const plume = new T.CatmullRomCurve3(
      curved([
        [2.1 + i * 0.065, 0.175, 0],
        [2.045 + i * 0.05, 0.39 + i * 0.036, 0.024 * Math.sin(i)],
        [1.92 + i * 0.06, 0.55 + i * 0.057, 0.015],
        [1.49 + i * 0.069, 0.55 + i * 0.06, 0.03 * Math.cos(i)],
      ]).map(([x, y, z]) => new T.Vector3(x, y, z)),
    )
    m.part(new T.TubeGeometry(plume, 18, 0.009, 5, false), red, [0, 0, 0])
  }
  for (const s of sides) m.rod(red, [2.23, -0.13, 0.04 * s], [1.52, -0.62, 0.156 * s], 0.012)
  eyes(m, 2.44, 0.036, 0.079, 0.05)
  return m
}

function sixgill() {
  const m = new Yard(),
    hide = 0x524c48,
    belly = 0xb8ad94
  body(
    m,
    [
      [-1.45, 0.083, 0.058, 0.046],
      [-1.16, 0.036, 0.093, 0.086],
      [-0.71, 0.011, 0.154, 0.154],
      [-0.24, 0, 0.23, 0.216],
      [0.39, 0, 0.287, 0.28],
      [0.84, 0, 0.291, 0.303],
      [1.18, 0.008, 0.257, 0.304],
      [1.52, 0.017, 0.218, 0.271],
      [1.76, 0.016, 0.164, 0.223],
      [1.91, 0.019, 0.079, 0.148],
      [1.956, 0.021, 0.017, 0.051],
    ],
    hide,
    belly,
  )
  fin(
    m,
    [
      [0.098, -0.819, 0.209],
      [0.189, -0.83, 0.126],
      [0.34, -0.892, 0.056],
      [0.393, -0.96, 0.003],
    ],
    hide,
  )
  fin(
    m,
    [
      [0.014, -1.41, 0.164],
      [0.12, -1.56, 0.236],
      [0.26, -1.81, 0.174],
      [0.43, -2.11, 0.105],
      [0.56, -2.31, 0.006],
    ],
    hide,
  )
  fin(
    m,
    [
      [0.05, -1.48, 0.13],
      [-0.095, -1.562, 0.104],
      [-0.206, -1.68, 0.004],
    ],
    hide,
  )
  for (const s of sides) {
    fin(
      m,
      [
        [s * 0.16, 0.604, 0.225],
        [s * 0.36, 0.515, 0.196],
        [s * 0.63, 0.299, 0.132],
        [s * 0.81, 0.08, 0.009],
      ],
      hide,
      true,
      -0.083,
      -0.173,
    )
    fin(
      m,
      [
        [s * 0.073, -0.468, 0.16],
        [s * 0.23, -0.603, 0.101],
        [s * 0.31, -0.735, 0.008],
      ],
      hide,
      true,
      -0.11,
      -0.17,
    )
    for (let i = 0; i < 6; i++) {
      const x = 0.784 + i * 0.058
      const slit = new T.CatmullRomCurve3([
        new T.Vector3(x - 0.035, 0.106, s * 0.28),
        new T.Vector3(x, 0.005, s * 0.305),
        new T.Vector3(x - 0.009, -0.078, s * 0.293),
        new T.Vector3(x - 0.036, -0.153, s * 0.251),
      ])
      m.part(new T.TubeGeometry(slit, 10, 0.009 - 0.0006 * i, 5), 0x20191b, [0, 0, 0])
    }
    const lip = new T.CatmullRomCurve3([
      new T.Vector3(1.36, -0.091, 0.26 * s),
      new T.Vector3(1.55, -0.118, 0.21 * s),
      new T.Vector3(1.72, -0.132, 0.127 * s),
      new T.Vector3(1.8, -0.129, 0),
    ])
    m.part(new T.TubeGeometry(lip, 14, 0.011, 6), ink, [0, 0, 0])
    m.part(new T.SphereGeometry(0.028, 12, 8), 0x67857c, [1.665, 0.049, 0.24 * s])
    m.part(new T.SphereGeometry(0.019, 12, 8), 0x0b1413, [1.68, 0.05, 0.253 * s])
    m.part(new T.SphereGeometry(0.006, 8, 6), 0xc2e9d1, [1.686, 0.058, 0.267 * s])
  }
  return m
}

const dragonLure: Point = [0.273, -0.087, 0]
function dragonfish() {
  const m = new Yard(),
    skin = 0x161827
  const spine = body(
    m,
    [
      [-0.203, 0.002, 0.005, 0.003],
      [-0.15, 0.002, 0.012, 0.008],
      [-0.06, -0.003, 0.024, 0.015],
      [0.056, -0.001, 0.027, 0.019],
      [0.13, 0.002, 0.031, 0.023],
      [0.156, 0.009, 0.031, 0.026],
      [0.18, 0.016, 0.025, 0.024],
      [0.207, 0.023, 0.014, 0.017],
      [0.23, 0.021, 0.005, 0.009],
    ],
    skin,
    0x342545,
  )
  function section(x: number) {
    const i = spine.findIndex(([u]) => u >= x)
    const a = spine[i - 1],
      b = spine[i]
    return a.map((v, j) => T.MathUtils.lerp(v, b[j], (x - a[0]) / (b[0] - a[0])))
  }
  eyes(m, 0.186, 0.025, 0.0198, 0.0105)
  for (const side of sides) {
    fin(
      m,
      [
        [0, -0.19, 0.013],
        [side * 0.019, -0.216, 0.016],
        [side * 0.036, -0.243, 0.002],
      ],
      0x383345,
    )
    fin(
      m,
      [
        [side * 0.012, -0.135, 0.033],
        [side * 0.028, -0.166, 0.017],
        [side * 0.035, -0.19, 0.002],
      ],
      skin,
    )
    fin(
      m,
      [
        [side * 0.016, 0.111, 0.014],
        [side * 0.034, 0.095, 0.01],
        [side * 0.05, 0.069, 0.001],
      ],
      0x33334d,
      true,
      -0.003,
      -0.42,
    )
    const jaw: Point[] = [
      [0.144, -0.014, 0.019 * side],
      [0.182, -0.031, 0.021 * side],
      [0.216, -0.034, 0.014 * side],
      [0.235, -0.028, 0.001 * side],
    ]
    for (let i = 1; i < jaw.length; i++) m.rod(0x392838, jaw[i - 1], jaw[i], 0.0043)
    m.face(jaw[0], jaw[1], jaw[2], 0x250e1d)
    m.face(jaw[0], jaw[2], jaw[3], 0x250e1d)
    for (let i = 0; i < 11; i++) {
      const u = i / 10,
        x = 0.175 + u * 0.054
      const h = 0.009 + 0.009 * Math.sin(i * 5.9) ** 2 + 0.013 * (i === 9 ? 1 : 0)
      const [, y, height, width] = section(x)
      for (const sign of sides) {
        const base = sign > 0 ? -0.03 : y - 0.72 * height
        const tooth = new T.ConeGeometry(0.00145, h, 6).rotateZ(
          (sign < 0 ? Math.PI : 0) + 0.19 * sign,
        )
        m.part(tooth, 0xe3dfc7, [
          x - 0.08 * h,
          base + sign * 0.47 * h,
          side * (sign > 0 ? 0.019 - 0.014 * u * u : width * 0.61),
        ])
      }
    }
    m.part(new T.SphereGeometry(1, 12, 8).scale(0.009, 0.003, 0.0025), 0xff1c32, [
      0.18,
      0.011,
      side * 0.024,
    ])
    for (let i = 0; i < 21; i++) {
      const [x, y, h, w] = section(0.139 - (0.296 * i) / 20)
      m.part(new T.IcosahedronGeometry(0.0023, 1), 0x24edff, [x, y - h * 0.44, side * w * 0.9])
    }
  }
  const stalk = new T.CatmullRomCurve3(
    [[0.228, -0.029, 0], [0.235, -0.072, 0], [0.253, -0.098, 0], dragonLure].map(
      ([x, y, z]) => new T.Vector3(x, y, z),
    ),
  )
  m.part(new T.TubeGeometry(stalk, 22, 0.00135, 6), 0x844856, [0, 0, 0])
  m.part(new T.SphereGeometry(0.006, 12, 8), 0x24edff, dragonLure)
  return m
}

const bulb: Point = [0.116, 0.088, 0]
function seadevil() {
  const m = new Yard(),
    skin = 0x30262a
  body(
    m,
    [
      [-0.088, 0.003, 0.009, 0.008],
      [-0.059, 0.002, 0.018, 0.013],
      [-0.028, -0.001, 0.048, 0.036],
      [0.011, -0.004, 0.061, 0.046],
      [0.045, -0.001, 0.055, 0.044],
      [0.061, 0.004, 0.045, 0.035],
      [0.068, 0.006, 0.026, 0.024],
    ],
    skin,
    0x493337,
  )
  fin(
    m,
    [
      [-0.034, -0.127, 0.003],
      [0, -0.11, 0.024],
      [0.036, -0.125, 0.003],
    ],
    0x443338,
  )
  fin(
    m,
    [
      [0.028, -0.043, 0.021],
      [0.046, -0.054, 0.018],
      [0.055, -0.069, 0.002],
    ],
    skin,
  )
  for (const s of sides)
    fin(
      m,
      [
        [s * 0.024, -0.011, 0.017],
        [s * 0.046, -0.023, 0.021],
        [s * 0.068, -0.042, 0.004],
      ],
      skin,
      true,
      -0.009,
      -0.18,
    )
  eyes(m, 0.054, 0.03, 0.032, 0.0065)

  const lip = (a: number): Point => [
    0.089 - 0.014 * Math.cos(a) - 0.012 * Math.sin(a) ** 2,
    0.001 + 0.047 * Math.cos(a),
    0.043 * Math.sin(a) * (1 - 0.14 * Math.cos(a)),
  ]
  const rim = Array.from({ length: 48 }, (_, i) => lip((i * Math.PI) / 24))
  const cheek = ([, y, z]: Point): Point => [0.037, y * 0.79, z * 0.93]
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i],
      b = rim[(i + 1) % rim.length]
    m.panel(cheek(a), cheek(b), b, a, skin)
    m.face([0.069, 0, 0], a, b, 0x080309)
    m.rod(0x684043, a, b, 0.0024)
  }
  for (let i = 0; i < 29; i++) {
    const a = (i * 2 * Math.PI) / 29,
      [x, y, z] = lip(a)
    const length = (0.007 + 0.015 * Math.abs(Math.cos(a)) ** 3) * (0.8 + 0.28 * Math.sin(i * 7.3))
    const tip: Point = [
      x + 0.006 * Math.cos(a) * Math.abs(Math.cos(a)),
      y - length * Math.cos(a),
      z - 0.67 * length * Math.sin(a),
    ]
    const axis = new T.Vector3(...tip).sub(new T.Vector3(x, y, z))
    const fang = new T.ConeGeometry(0.0016, axis.length(), 6)
    fang.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
    )
    m.part(fang, 0xe6d9ac, [(x + tip[0]) / 2, (y + tip[1]) / 2, (z + tip[2]) / 2])
  }
  const stalk = new T.CatmullRomCurve3([
    new T.Vector3(0.033, 0.044, 0),
    new T.Vector3(0.04, 0.086, 0),
    new T.Vector3(0.075, 0.115, 0),
    new T.Vector3(0.105, 0.109, 0),
    new T.Vector3(...bulb),
  ])
  m.part(new T.TubeGeometry(stalk, 22, 0.00135, 6), 0x775959, [0, 0, 0])
  m.part(new T.SphereGeometry(0.0056, 12, 8), 0x98ffff, bulb)
  return m
}

function lureGlow() {
  const size = 64,
    pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 32
    pixels.set(
      [
        131,
        244,
        255,
        Math.min(255, Math.round(620 * Math.exp(-r * r * 182) + 94 * Math.exp(-r * r * 6))),
      ],
      i * 4,
    )
  }
  const map = new T.DataTexture(pixels, size, size)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return new T.SpriteMaterial({ map, blending: T.AdditiveBlending, depthWrite: false, fog: false })
}

function humpback() {
  const m = new Yard(),
    hide = 0x26363e
  const spine = curved([
    [-5.93, 0.12, 0.07, 0.13],
    [-5.52, 0.13, 0.18, 0.14],
    [-4.94, 0.13, 0.28, 0.19],
    [-4.12, 0.11, 0.43, 0.31],
    [-3.41, 0.06, 0.61, 0.48],
    [-2.8, 0.03, 0.76, 0.63],
    [-2.13, 0, 0.87, 0.74],
    [-1.31, -0.01, 0.99, 0.86],
    [-0.43, -0.047, 1.08, 0.99],
    [0.53, -0.062, 1.14, 1.06],
    [1.62, -0.053, 1.12, 1.1],
    [2.37, -0.063, 1.02, 1.125],
    [3.08, -0.08, 0.86, 1.08],
    [3.7, -0.099, 0.68, 0.98],
    [4.29, -0.13, 0.53, 0.83],
    [4.72, -0.14, 0.414, 0.65],
    [5.14, -0.14, 0.318, 0.39],
    [5.38, -0.147, 0.15, 0.13],
    [5.42, -0.15, 0.047, 0.044],
  ])
  body(m, spine, hide, 0xe1e2d9)
  fin(
    m,
    [
      [0.53, -2.65, 0.83],
      [0.79, -2.71, 0.46],
      [1.09, -2.93, 0.18],
      [1.21, -3.13, 0.012],
    ],
    hide,
  )
  for (const s of sides) {
    fin(
      m,
      [
        [0.03 * s, -5.79, 0.18],
        [0.52 * s, -5.89, 0.49],
        [1.26 * s, -6.14, 0.49],
        [1.97 * s, -6.51, 0.31],
        [2.49 * s, -6.93, 0.007],
      ],
      hide,
      true,
      0.13,
      -0.064,
    )
    const flipper = [
      [0.77 * s, 1.7, 0.43],
      [1.42 * s, 1.33, 0.49],
      [2.09 * s, 0.72, 0.46],
      [2.89 * s, -0.16, 0.42],
      [3.78 * s, -1.11, 0.29],
      [4.28 * s, -1.83, 0.018],
    ]
    fin(m, flipper, 0xe1e4dc, true, -0.3, -0.21)
    const lip = new T.CatmullRomCurve3([
      new T.Vector3(2.62, -0.28, s * 1.109),
      new T.Vector3(3.38, -0.24, s * 1.05),
      new T.Vector3(4.12, -0.19, s * 0.886),
      new T.Vector3(4.85, -0.11, s * 0.597),
      new T.Vector3(5.36, -0.081, s * 0.102),
    ])
    m.part(new T.TubeGeometry(lip, 24, 0.028, 6), ink, [0, 0, 0])
    for (const [x, y, h, w] of spine.slice(-18, -3)) {
      m.part(new T.SphereGeometry(0.057 - 0.008 * (x - 3), 8, 5), 0x465257, [
        x,
        y + 0.8 * h,
        s * 0.6 * w,
      ])
    }
    for (const [z, x, r] of curved(flipper).slice(2, -1)) {
      m.part(new T.SphereGeometry(0.06, 8, 6), ivory, [x + r, -0.3 - 0.21 * Math.abs(z), z])
    }
    m.part(new T.SphereGeometry(1, 12, 6).scale(0.184, 0.024, 0.055).rotateY(s * 0.25), ink, [
      2.35,
      0.954,
      s * 0.093,
    ])
  }
  eyes(m, 2.77, -0.126, 1.09, 0.048)
  return m
}

function seal() {
  const m = new Yard(),
    hide = 0x877f70
  body(
    m,
    [
      [-0.67, 0.016, 0.053, 0.057],
      [-0.53, 0.013, 0.099, 0.115],
      [-0.27, 0, 0.17, 0.168],
      [0.04, 0.004, 0.193, 0.201],
      [0.26, 0.015, 0.178, 0.169],
      [0.43, 0.056, 0.131, 0.123],
      [0.54, 0.103, 0.116, 0.127],
      [0.636, 0.109, 0.125, 0.126],
      [0.728, 0.088, 0.083, 0.103],
      [0.795, 0.074, 0.048, 0.067],
      [0.828, 0.077, 0.013, 0.029],
    ],
    hide,
    0xd7c9ae,
  )
  eyes(m, 0.691, 0.145, 0.107, 0.032)
  for (const s of sides) {
    fin(
      m,
      [
        [0.014 * s, -0.638, 0.076],
        [0.088 * s, -0.74, 0.159],
        [0.171 * s, -0.867, 0.097],
        [0.203 * s, -0.964, 0.005],
      ],
      hide,
      true,
      0.014,
      0.036,
    )
    fin(
      m,
      [
        [0.13 * s, 0.216, 0.076],
        [0.226 * s, 0.157, 0.085],
        [0.335 * s, 0.044, 0.079],
        [0.378 * s, -0.033, 0.017],
      ],
      hide,
      true,
      -0.02,
      -0.33,
    )
    m.part(new T.SphereGeometry(1, 16, 9).scale(0.071, 0.051, 0.053), 0xc6b7a0, [
      0.757,
      0.067,
      0.053 * s,
    ])
    m.part(new T.SphereGeometry(1, 9, 5).scale(0.026, 0.022, 0.019), ink, [0.807, 0.103, 0.018 * s])
    for (let j = 0; j < 8; j++) {
      const y = 0.042 + 0.009 * j
      const w = new T.CatmullRomCurve3([
        new T.Vector3(0.79, y, 0.077 * s),
        new T.Vector3(0.81, y + 0.007, 0.111 * s),
        new T.Vector3(0.825 - 0.005 * j, y - 0.028 + j * 0.003, s * (0.172 + 0.036 * Math.sin(j))),
      ])
      m.part(new T.TubeGeometry(w, 5, 0.00115, 4), ivory, [0, 0, 0])
    }
  }
  return m
}

function octopus() {
  const m = new Yard(),
    mantle = 0xad5030
  m.part(
    new T.SphereGeometry(1, 20, 13).scale(0.238, 0.17, 0.181).rotateZ(-0.4),
    mantle,
    [-0.096, 0.25, 0],
  )
  m.part(new T.SphereGeometry(1, 18, 11).scale(0.148, 0.128, 0.178), 0xc76538, [0.095, 0.18, 0])
  for (const s of sides) {
    m.part(new T.SphereGeometry(0.055, 14, 9), 0xdb9a36, [0.138, 0.245, 0.138 * s])
    m.part(new T.SphereGeometry(1, 12, 7).scale(0.044, 0.009, 0.014), ink, [0.147, 0.25, 0.182 * s])
    m.part(new T.SphereGeometry(1, 10, 6).scale(0.077, 0.043, 0.068), mantle, [
      0.123,
      0.287,
      0.128 * s,
    ])
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      dir = i % 2 === 0 ? 1 : -1
    const arm: Point[][] = []
    let x = 0.077 + 0.104 * Math.cos(a),
      z = 0.104 * Math.sin(a)
    for (let j = 0; j <= 24; j++) {
      const t = j / 24
      const angle = a + 0.44 * Math.sin(t * 7 + i) + dir * 4.4 * t ** 5
      const r = 0.066 * (1 - 0.96 * t)
      if (j) {
        x += (0.025 + 0.003 * Math.sin(i * 3)) * Math.cos(angle)
        z += (0.025 + 0.003 * Math.sin(i * 3)) * Math.sin(angle)
      }
      const y = 0.028 + 0.112 * (1 - t) ** 4 + 0.018 * Math.cos(11 * t + i) + 0.04 * t ** 3
      arm.push(
        Array.from({ length: 8 }, (_, k): Point => {
          const f = (k * Math.PI) / 4,
            w = r * Math.sin(f)
          return [x - w * Math.sin(angle), y + r * Math.cos(f), z + w * Math.cos(angle)]
        }),
      )
      if (j > 4 && !(j % 2))
        for (const k of [3, 5]) m.part(new T.IcosahedronGeometry(r * 0.32), 0xeec397, arm[j][k])
    }
    m.skin(arm, (_, j) => (j === 3 || j === 4 ? 0xf6b17b : mantle))
  }
  return m
}

const species = {
  humpback,
  seal,
  octopus,
  sixgill,
  seadevil,
  dragonfish,
  atolla: crownJelly,
  girdle: ribbonJelly,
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

type Route = [
  id: Species,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  speed: number,
  phase: number,
  scale: number,
  feedingEnd?: 1 | -1,
]
const routes: Route[] = [
  ['shark', -8, -5.4, -201, 13, 9, 0.084, -0.18, 1.14],
  ['humpback', -14, -5.5, -158, 26, 19, 0.077, 0.61, 1.08],
  ['humpback', -80, -4.6, 41, 22, 16, 0.084, 2.05, 0.86],
  ['humpback', -266, -5.2, -71, 24, 21, 0.069, -0.81, 1.12],
  ['humpback', 65, -5.9, 167, 21, 25, 0.076, 1.42, 0.98],
  ['seal', -185, -6, -77, 9.4, 8.6, 0.187, 0.56, 1.04],
  ['seal', -184, -9.6, -76, 8.8, 10.4, 0.162, 2.31, 0.81],
  ['seal', -29, -4.8, -78, 8, 11, 0.185, -1.3, 0.92],
  ['octopus', -140, floorAt(-140, -43), -43, 0.16, 0.11, 0.31, 0.2, 1],
  ['octopus', -120, floorAt(-120, 112), 112, 0.16, 0.11, 0.27, 2.51, 0.95],
  ['octopus', 99, floorAt(99, -91), -91, 0.16, 0.11, 0.29, 1.11, 1.07],
  ['shark', -192, -13, 20, 11, 8, 0.091, 1.4, 0.89],
  ['manta', 17, -5.7, 164, 6, 8, 0.116, -0.91, 1],
  ['manta', 18, -4.2, 162, 6, 8, 0.116, -0.45, 0.76],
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
  ['sixgill', -17, -92, -208, 8, 5, 0.103, -0.42, 1],
  ['sixgill', -282, -34, -53, 9, 9, 0.12, -1.56, 1.11],
  ['sixgill', -138, -54, 196, 13, 9, 0.088, 0.79, 1.02],
  ['sixgill', -224, -88, 24, 9, 7, 0.082, 1.2, 0.92],
  ['sixgill', 78, -79, 164, 6, 9, 0.093, 0.72, 0.95],
  ['sixgill', -6, -56, -55, 9, 7, 0.099, 1.8, 0.88],
  ['sixgill', -75, -48, 23, 10, 8, 0.094, 0.2, 1],
  ['sixgill', -48, -62, 64, 8, 6, 0.089, 0.6, 0.96],
  ['sixgill', 46, -58, 142, 8, 6, 0.11, 2.8, 0.91],
  ['dragonfish', -14, -86, -204, 2, 1.6, 0.14, 0.1, 1],
  ['atolla', -222, -81, 27, 1.1, 1, 0.066, 0.4, 1],
  ['girdle', -50, -62, 65, 2.5, 1.5, 0.095, 0.2, 1],
  ['dragonfish', 60, -88.2, -22, 2.1, 2.5, 0.17, 0.7, 1],
  ['dragonfish', 70, -87.4, -23, 1.85, 2.45, 0.17, 2.4, 0.91],
  ['dragonfish', 76, -61, -6, 2, 1.8, 0.14, 1.8, 0.97],
  ['atolla', 37, -53, -6, 1.68, 1.8, 0.074, 0.74, 1],
  ['atolla', 37, -51, -6, 1.4, 1.2, 0.083, 2.5, 0.83],
  ['atolla', 37, -52, -6, 1.55, 1.45, 0.092, 4.35, 0.91],
  ['atolla', 60, -86, -23, 1.4, 2.2, 0.08, 3.1, 1],
  ['atolla', 69.8, -88.8, -23, 1.3, 1.2, 0.091, 1.9, 0.91],
  ['girdle', 42, -67, -23, 1.45, 1.8, 0.125, 3.7, 1],
  ['girdle', 42, -68.6, -23, 1.35, 1.5, 0.138, 1.2, 0.79],
  ['girdle', 52, -69, 12, 1.38, 1, 0.11, 0.6, 0.95],
  ['girdle', 60, -87, -22, 1.43, 1.35, 0.125, 2.9, 0.91],
  ['seadevil', -17, -92, -205, 1.3, 1, 0.083, 0.6, 1],
  ['seadevil', -224, -91, 28, 1.5, 1, 0.074, 2.3, 0.91],
  ['seadevil', 30, -66, -178, 2, 1.5, 0.066, 1, 1],
  ['seadevil', 79, -90, 166, 2, 2, 0.055, 1.8, 0.94],
  ['seadevil', -8, -84, -190, 1.6, 1.2, 0.064, -0.31, 1],
  ['seadevil', -48, -68, 64, 1.8, 1.4, 0.071, 1.5, 0.95],
  ['seadevil', 63, -90, -22, 1.3, 1.1, 0.093, 2, 1],
  ['squid', -276, -34, 1, 10, 8, 0.075, 0.33, 1.12],
  ['squid', 60, -58, 168, 11, 10, 0.064, -0.85, 1.08],

  ['tuna', -55, -18, -24, 10, 8, 0.21, 0.3, 1.06],
  ['tuna', -55, -19, -24, 10, 8, 0.21, 0.09, 0.89],
  ['manta', -120, -16, 22, 10, 8, 0.094, 1.09, 1.1],
  ['shark', -174, -27, 38, 10, 8, 0.13, 1.34, 1.02],
  ['sunfish', -50, -18, 43, 10, 8, 0.064, 0.81, 1.07],
  ['hammerhead', 27, -32, 95, 10, 8, 0.118, 0.76, 1.12],
  ['manta', -195, -21, -150, 10, 8, 0.112, -0.46, 1.06],
  ['shark', -22, -34, -116, 10, 8, 0.106, 1.81, 1.04],
  ['oarfish', -210, -47, 18, 10, 8, 0.076, 0.18, 1.1],

  ['tuna', -216, -5.1, -91, 12, 14, 0.21, -1.3, 1.06, 1],
  ['tuna', -216, -5.6, -91, 13, 14, 0.21, -1.67, 0.92],
  ['manta', -70, -4.8, -212, 19, 13, 0.082, 1.7, 1.12],
  ['dolphin', -90, -4.3, 81, 11, 8, 0.22, 1.68, 1.12, -1],
  ['orca', -176, -6, -145, 16, 12, 0.143, 0.81, 2.42, 1],
  ['orca', -176, -4.5, -145, 16, 11, 0.143, 0.33, 1.66],
  ['hammerhead', -153, -5.1, 182, 11, 13, 0.119, -2.3, 1.08],
  ['shark', -236, -5.1, -8, 14, 12, 0.071, -0.2, 0.94],
  ['tuna', -65, -4.5, 193, 16, 11, 0.19, 1.5, 1.04, -1],
  ['dolphin', 29, -5.1, -178, 19, 14, 0.153, 0.65, 1.02, -1],
  ['dolphin', 29, -3.8, -178, 18, 14, 0.153, 0.43, 0.87],
  ['sunfish', -172, -5.1, -83, 13, 10, 0.067, 2.2, 1.15],
  ['seal', -44, -4.9, -14, 8, 6, 0.16, 0.78, 0.92],
  ['seal', -121, -5.1, 11, 9, 7, 0.2, -0.28, 0.97],
  ['seal', -38, -5, 95, 8, 6, 0.23, 2.2, 0.84],
  ['seal', 85, -5, 55, 8, 7, 0.18, 0.82, 0.95],
  ['seal', -104, -5, 104, 8, 6, 0.18, 1.1, 0.87],
  ['dolphin', -49, -4.8, 27, 10, 9, 0.18, -1.9, 0.93],
  ['dolphin', -51, -4, 26, 10, 8, 0.18, -2.3, 0.76],
  ['dolphin', -117, -5, -63, 13, 10, 0.175, 0.43, 0.85],
  ['dolphin', 25, -5, -91, 10, 11, 0.2, -0.5, 0.91],
  ['dolphin', -154, -4.4, 54, 9, 8, 0.18, 2.44, 0.91],
  ['turtle', -71, -5, -16, 5, 4, 0.19, -0.7, 1],
  ['turtle', -128, -4, 77, 5, 5, 0.14, 0.31, 0.87],
  ['turtle', 12, -4, 42, 4, 3, 0.15, 2.71, 1.01],
  ['turtle', -78, -4, 106, 6, 4, 0.15, 2.81, 0.88],
  ['manta', -23, -6, 47, 8, 8, 0.12, 0.74, 0.95],
  ['manta', -76, -5, -105, 8, 7, 0.13, -0.4, 0.94],
  ['tuna', -39, -4.7, -41, 10, 7, 0.2, 2.4, 0.91, 1],
  ['tuna', -37, -5.1, -40, 10, 7, 0.2, 2.1, 0.97],
  ['tuna', -142, -5, -40, 10, 8, 0.2, 2.4, 1, -1],
  ['tuna', 55, -5, 65, 10, 8, 0.18, 1.7, 0.86, 1],
  ['sunfish', -18, -6, -117, 6, 5, 0.1, 0.67, 0.94],
  ['shark', 8, -5.1, 193, 14, 11, 0.079, -1.5, 1.02],
  ['dolphin', -46, -4.8, -3, 12, 14, 0.195, -2.1, 1.04, 1],
  ['dolphin', -46, -4, -3, 12, 13, 0.195, -2.47, 0.77],
  ['hammerhead', -123, -5.1, -48, 16, 8, 0.122, 1.3, 1.2, -1],
  ['sunfish', -32, -5.1, 216, 11, 9, 0.074, -0.88, 0.96],
  ['tuna', -55, -5.1, -105, 13, 12, 0.23, -0.5, 1.03, 1],
  ['tuna', -55, -4.5, -105, 14, 12, 0.23, -0.78, 0.87],
  ['manta', -209, -5.1, 83, 14, 15, 0.086, 1.62, 1.08],
  ['shark', -135, -5.1, -156, 12, 14, 0.073, 0.76, 1.06],
  ['tuna', 106, -5.1, 81, 19, 9, 0.176, 1.15, 1.11, -1],
  ['manta', 64, -4.6, 62, 15, 11, 0.093, 0.57, 0.92],
  ['dolphin', -120, -5.1, -197, 15, 15, 0.17, -0.17, 1.09, 1],
  ['hammerhead', 72, -5.1, -156, 15, 9, 0.114, 2.81, 1.1],
  ['dolphin', -199, -4.6, 130, 18, 10, 0.152, 0.9, 1, -1],
  ['shark', 101, -5.1, -113, 14, 12, 0.077, -2.63, 0.88],
  ['tuna', -93, -4.4, -158, 14, 13, 0.208, 1.93, 1.07, -1],
  ['sunfish', -140, -5.1, 62, 16, 9, 0.076, -1.14, 0.85],
  ['dolphin', -221, -5.1, -49, 12, 12, 0.21, -0.89, 1.02, 1],
  ['hammerhead', 97, -5.1, 120, 17, 12, 0.114, 1.7, 1.09, 1],
  ['dolphin', -83, -5.1, -27, 15, 10, 0.183, 0.41, 0.89, -1],
]

const heaveBySpecies: Partial<Record<Species, number>> = {
  octopus: 0.015,
  seadevil: 0.15,
  atolla: 0.14,
  girdle: 0.21,
  dragonfish: 0.22,
  dolphin: 0.98,
  orca: 0.98,
  turtle: 0.26,
}

export function routeCount(id: Species) {
  return routes.filter(([species]) => species === id).length
}

export function createWildlife(
  scene: T.Object3D,
  material: (species: Species) => T.Material,
  scenery: T.Mesh[] = [],
  mineral?: T.Material,
) {
  const shapes = new Map<Species, T.Mesh>()
  const glow = lureGlow()
  const animals = routes.map(([id, x, y, z, rx, rz, speed, phase, scale, feeding]) => {
    let template = shapes.get(id)
    if (!template) {
      const surface = species[id]().meshGeometry()
      if (id === 'octopus') surface.translate(0, -0.21, 0)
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
    const lure = id === 'seadevil' || id === 'dragonfish' ? new T.Sprite(glow) : undefined
    if (lure) {
      lure.position.set(...(id === 'dragonfish' ? dragonLure : bulb))
      mesh.add(lure)
    }
    const heave = heaveBySpecies[id] ?? 0.6
    const frequency = lure ? 0.21 : id === 'oarfish' || id === 'sunfish' ? 0.18 : 0.33
    const bait = feeding && new T.Vector3(x, y, z + feeding * rz)
    return {
      id,
      mesh,
      x,
      y,
      z,
      rx,
      rz,
      speed,
      phase,
      heave,
      frequency,
      lure,
      bait,
      jetAt: -Infinity,
      jetDirection: new T.Vector3(),
      jets: 0,
    }
  })
  const encounters = createEncounters(scene, animals, scenery, mineral)
  function update(t: number, eye: T.Vector3, sim?: Simulation) {
    let proximity = 0
    for (const {
      id,
      mesh,
      x,
      y,
      z,
      rx,
      rz,
      speed,
      phase,
      heave,
      frequency,
      lure,
      jetAt,
      jetDirection,
      jets,
    } of animals) {
      const jetAge = Math.max(0, t - jetAt)
      const rejoin = jets ? T.MathUtils.smootherstep(jetAge, 0.8, 4) : 1
      const arc = jets ? (6 / Math.max(rx, rz)) * (jets - 1 + rejoin) : 0
      const rest = id === 'humpback' && sim ? (t + phase * 64 + 220) % 220 : 0
      const slow = rest > 0 ? T.MathUtils.smootherstep(rest, 35, 90) : 0
      const elapsed =
        id === 'humpback' && sim ? t - 27 * (Math.floor((t + phase * 64) / 220) + slow) : t
      const a = elapsed * speed + phase - arc,
        h = t * frequency + phase
      const sin = Math.sin(a),
        cos = Math.cos(a)
      mesh.position.set(
        x + rx * sin,
        y + heave * Math.sin(h) + (id === 'octopus' ? 0.21 : 0),
        z + rz * cos,
      )
      if (rejoin < 1) {
        const pulse = 2.4 * jetAge
        const travel = 6 * (1 - (1 + pulse) * Math.exp(-pulse))
        mesh.position.addScaledVector(jetDirection, -travel * (1 - rejoin))
      }
      if (id === 'humpback' && sim) mesh.position.y += 2.35 * Math.sin(Math.PI * slow) ** 2
      const distance2 = mesh.position.distanceToSquared(eye)
      mesh.visible = distance2 < (lure ? 16 : 30) ** 2
      if (!mesh.visible) continue
      if (lure) {
        const d = Math.sqrt(distance2)
        lure.scale.setScalar(
          (0.095 + 0.047 * d) *
            (1 + 0.095 * Math.sin(h * 5)) *
            (1 - T.MathUtils.smoothstep(d, 9, 16)),
        )
      }
      if (id === 'squid' || (!sim && id === 'sixgill')) {
        proximity = Math.max(proximity, 1 - T.MathUtils.smoothstep(Math.sqrt(distance2), 3, 14))
      }
      const forward = Math.hypot(rx * cos, rz * sin) * speed
      const turn = (rx * rz * speed ** 3) / (forward * forward)
      mesh.rotation.set(
        0.046 * Math.sin(h * 1.7) + Math.atan((forward * turn) / 2.6),
        Math.atan2(rz * sin, rx * cos),
        Math.atan2(heave * frequency * Math.cos(h), forward),
        'YZX',
      )
    }
    encounters.update(t, eye, sim)
    return Math.max(proximity, encounters.proximity)
  }
  return {
    animals,
    update,
    get shadow() {
      return encounters.shadow
    },
    get whale() {
      return encounters.whale
    },
  }
}
