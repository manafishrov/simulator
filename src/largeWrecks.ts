import { deckhouses } from './interiors.ts'
import * as T from 'three'
import { randomSequence } from './terrain.ts'
import { Yard, type Point } from './yard.ts'

const oak = 0x71432a,
  rust = 0xa4562b,
  iron = 0x594737,
  dark = 0x182222,
  deck = 0x857155
const steel = 0x657470,
  paint = 0xb8b9a1
const sides = [-1, 1]

// The surviving bow section. The forecastle rises above the well deck,
// with the fallen mast reaching back towards the torn promenade.
export function titanic() {
  const m = new Yard(),
    random = randomSequence(1912)
  const frames = [
    [-21, 4.9, 3.1],
    [-17, 5.2, 4.3],
    [-10, 5.2, 4.9],
    [-3, 5, 4.9],
    [2, 4.8, 4.9],
    [7, 4.3, 5.1],
    [11, 3.7, 5.4],
    [15, 2.7, 5.65],
    [18, 1.6, 5.9],
    [20, 0.71, 6.04],
    [21.4, 0.08, 6.15],
  ]
  m.skin(
    frames.map(([z, w, h]) => [
      [-w, h, z],
      [-w, h - 0.28, z],
      [-0.94 * w, 1.1, z],
      [-0.75 * w, -0.4, z - 0.7],
      [0.75 * w, -0.4, z - 0.7],
      [0.94 * w, 1.1, z],
      [w, h - 0.28, z],
      [w, h, z],
    ]),
    (_, j) => (j === 7 ? deck : j === 1 || j === 5 ? 0x493c33 : rust),
    (i, j) => j === 7 && (i === 4 || i === 6),
  )
  // Cut right through the deck between stations. Side plating and hatch
  // coamings stop at the aperture, leaving two ways into the same hold.
  for (const i of [4, 6]) {
    const [a, b, c] = frames[i - 1],
      [z, w, h] = frames[i]
    for (const s of sides) {
      m.panel([s * b, c, a], [s * 1.46, c, a], [s * 1.46, h, z], [s * w, h, z], deck)
      m.panel(
        [s * 1.46, c, a],
        [s * 1.46, c + 0.23, a],
        [s * 1.46, h + 0.23, z],
        [s * 1.46, h, z],
        rust,
      )
      m.rod(iron, [s * 1.46, c + 0.23, a], [s * 1.46, h + 0.23, z], 0.049)
    }
    for (const [u, y] of [
      [a, c],
      [z, h],
    ])
      m.box(iron, 0, y + 0.11, u, 2.96, 0.22, 0.1, true)
  }
  for (const s of sides) {
    for (let i = 1; i < frames.length; i++) {
      const [z, w, h] = frames[i],
        [a, b, c] = frames[i - 1]
      const at = (t: number, lift: number): Point => [
        s * (b + (w - b) * t),
        c + (h - c) * t + lift,
        a + (z - a) * t,
      ]
      const n = Math.ceil((z - a) / 0.8)
      for (let j = 0; j < n; j++) {
        const t = j / n
        if (i > 4 && (j !== 2 || i > 7)) {
          m.rod(iron, at(t, 0), at(t, 0.47), 0.024)
          for (const y of [0.22, 0.47]) m.rod(rust, at(t, y), at((j + 1) / n, y), 0.022)
        }
        const [x, y, u] = at(t, -0.73)
        if (i < 8) m.rod(dark, [x - s * 0.16, y, u], [x + s * 0.02, y, u], 0.108)
        // Iron oxide hangs in uneven fringes below deck seams.
        for (let k = 0; k < 3; k++) {
          const [px, py, pz] = at(t + random() / n, -0.13)
          const length = 0.12 + random() ** 3 * 1.6
          m.part(
            new T.ConeGeometry(0.036 + random() * 0.072, length, 5).rotateX(Math.PI),
            random() < 0.5 ? rust : iron,
            [px, py - length * 0.5, pz],
          )
        }
      }
    }
    for (const z of [9, 12.6, 16]) {
      const x = s * (z === 16 ? 1.38 : 2.21),
        y = 5.36 + 0.071 * (z - 9)
      m.rod(iron, [x, y - 0.25, z], [x, y + 0.49, z], 0.28, true)
      m.rod(rust, [x, y + 0.49, z], [x, y + 0.58, z], 0.37)
    }
    for (let j = 0; j < 6; j++) {
      const z = -21 - random() * 2.6
      m.rod(iron, [s * (4 - j * 0.5), 3.3, -20], [s * (4.8 - j * 0.5), random() * 2, z], 0.12, true)
    }
  }
  m.rod(iron, [0.3, 5.1, 5.2], [-2.8, 8.5, -11], 0.21, true)
  m.rod(rust, [-3.65, 6.92, -3.82], [1.12, 6.86, -4.65], 0.085)
  m.part(new T.TorusGeometry(0.63, 0.09, 6, 16).rotateX(Math.PI / 2), rust, [-1.12, 6.67, -2.4])
  m.scale(28.2 / 10.4, 2.85, 2.85)
  deckhouses(m, 'titanic')
  m.box(iron, 0, 2.94, 10, 17, 0.18, 41, true)
  for (const side of sides) {
    for (let i = 0; i < 10; i++) {
      const z = -8 + 4 * i
      m.box(iron, side * 7.8, 8.36, z, 0.36, 10.84, 0.37, true)
      m.box(rust, side * 6.38, 13.22, z, 3.34, 0.47, 0.3, true)
      const n = (i * 5 + side + 3) % 4
      for (let j = 0; j <= n; j++) {
        m.box(oak, side * (4 + (i % 2)), 3.57 + j * 1.09, z, 2.13, 1.05, 1.54, true)
        for (const k of sides)
          m.box(iron, side * (4 + (i % 2)) + k * 0.78, 3.57 + j * 1.09, z, 0.09, 1.07, 1.56)
      }
    }
    m.rod(iron, [side * 3.7, 3, 4.9], [side * 3.7, 14, 4.9], 0.085, true)
    m.rod(iron, [side * 3, 3, 4.9], [side * 3, 14, 4.9], 0.085, true)
    for (let j = 0; j < 32; j++)
      m.rod(rust, [side * 3, 3 + j * 0.34, 4.9], [side * 3.7, 3 + j * 0.34, 4.9], 0.036)
  }
  return m
}

// An interpretation of the retired carrier, with an angled deck,
// open galleries, an offset island and the remains of its deck markings.
export function oriskany() {
  const m = new Yard()
  const frames = [
    [-31, 3.25, -5, 5],
    [-26, 4.2, -6.4, 5.6],
    [-13, 4.6, -7.4, 6.1],
    [1, 4.65, -7.7, 6.8],
    [10, 4.3, -7.4, 6.25],
    [17, 3.75, -5.1, 5.3],
    [26, 2.25, -4.4, 4.4],
    [31, 0.18, -3.7, 3.7],
  ]
  m.skin(
    frames.map(([z, w]) => [
      [-w, 3.4, z],
      [-w * 0.94, 1.1, z],
      [-w * 0.63, -0.2, z],
      [w * 0.63, -0.2, z],
      [w * 0.94, 1.1, z],
      [w, 3.4, z],
    ]),
    (_, j) => (j === 5 ? dark : j === 0 || j === 4 ? steel : iron),
  )
  m.skin(
    frames.map(([z, , a, b]) => [
      [a, 5.75, z],
      [a, 5.35, z],
      [b, 5.35, z],
      [b, 5.75, z],
    ]),
    (_, j) => (j === 3 ? 0x44504c : steel),
  )
  for (const s of sides) {
    for (let i = 1; i < frames.length; i++) {
      const [z, w, l, r] = frames[i],
        [a, , b, c] = frames[i - 1]
      const x = s === 1 ? r : l
      m.rod(iron, [s === 1 ? c : b, 5.62, a], [x, 5.62, z], 0.092)
      m.rod(steel, [s * w * 0.77, 3.32, z], [x * 0.96, 5.39, z], 0.13, true)
    }
    for (let j = -9; j <= 9; j++) {
      const z = j * 3,
        x = s * (Math.abs(z) > 18 ? 2.27 : 3.76)
      m.box(steel, x, 4.34, z, 0.31, 2.1, 0.36, true)
      if (j % 4 !== 1) m.box(steel, x, 4.94, z, 0.22, 0.8, 3)
    }
    for (let j = -7; j <= 7; j++) {
      const z = j * 3.6,
        x = -0.087 * z - 0.52 + s * 1.66
      m.part(new T.BoxGeometry(0.086, 0.019, 3.46).rotateY(-0.087), paint, [x, 5.76, z])
    }
  }
  for (let j = -8; j <= 8; j++) {
    const z = 3.15 * j
    m.part(new T.BoxGeometry(0.16, 0.02, 1.74).rotateY(-0.087), 0xe2b651, [
      -0.087 * z - 0.52,
      5.76,
      z,
    ])
  }
  // Worn deck numerals at the bow, cut from the same painted steel.
  for (const z of [27.2, 28.5, 29.8]) m.box(paint, -0.87, 5.774, z, 1.23, 0.025, 0.26)
  m.box(paint, -0.38, 5.772, 28.5, 0.25, 0.024, 2.6)
  m.box(paint, 0.91, 5.774, 28.5, 1.44, 0.025, 0.26)
  m.box(paint, 0.31, 5.772, 29.16, 0.25, 0.024, 1.59)
  m.box(paint, 1.34, 5.772, 28.5, 0.25, 0.024, 2.86)
  for (const z of [-22, 16]) {
    m.box(iron, 1.55, 5.77, z, 3.2, 0.06, 4.7)
    m.box(steel, 1.55, 5.81, z, 3.02, 0.04, 4.52)
  }
  m.box(steel, 4.6, 7.15, 2, 2.25, 2.85, 9, true)
  m.box(iron, 4.55, 9.8, -1.12, 1.64, 2.9, 1.9, true)
  m.box(dark, 4.55, 11.28, -1.12, 1.41, 0.09, 1.62)
  for (let i = 0; i < 9; i++) {
    const z = -26 + i * 5.5
    m.rod(rust, [-4.4, 3.35, z], [-5.5, 5.34, z + 0.6], 0.084)
    m.rod(iron, [-4.4, 3.35, z], [-5.5, 5.34, z - 0.6], 0.084)
  }
  m.scale(59 / 15.4, 4.45, 277.7 / 62)
  deckhouses(m, 'oriskany')
  for (let i = -7; i <= 7; i++) {
    const z = i * 11
    m.box(iron, 0, 23.48, z, 29, 0.6, 0.26, true)
    for (const side of sides) {
      m.rod(steel, [side * 12.9, 23.3, z], [side * 12.9, 23.3, z + 11], 0.16)
      if (i % 3 === 0) m.rod(rust, [side * 12.9, 23.3, z], [side * 12.9, 15.15, z], 0.12, true)
      m.box(paint, side * 5.6, 15.15, z, 0.12, 0.05, 8.6)
    }
  }
  return m
}

// Blücher lies keel up. Each station gives distance along the wreck,
// half beam, deck edge and keel. The foredeck disappears into the silt.
export function blucher() {
  const m = new Yard(),
    random = randomSequence(1940)
  const frames = [
    [-32, 0.12, 2.48, 2.75],
    [-31, 1.46, 2.55, 3.05],
    [-29, 2.14, 2.52, 3.44],
    [-26, 2.68, 2.47, 3.83],
    [-23, 2.99, 2.39, 4.42],
    [-20, 3.23, 2.31, 5.06],
    [-16, 3.46, 2.2, 5.63],
    [-11, 3.58, 2.07, 5.89],
    [-6, 3.6, 1.95, 5.98],
    [-2, 3.6, 1.84, 5.96],
    [3, 3.6, 1.69, 5.87],
    [8, 3.57, 1.57, 5.75],
    [13, 3.42, 1.37, 5.58],
    [17, 3.13, 1.09, 5.39],
    [21, 2.67, 0.78, 5.13],
    [25, 1.99, 0.41, 4.79],
    [28, 1.23, 0.07, 4.35],
    [30, 0.63, -0.24, 3.78],
    [31.4, 0.29, -0.54, 2.51],
    [32, 0.035, -0.76, 0.16],
  ]
  const section = ([z, w, d, k]: number[]): Point[] => {
    const h = k - d
    const half: Point[] = [
      [w, d, z],
      [w, d + h * 0.31, z],
      [0.965 * w, d + h * 0.57, z],
      [0.86 * w, d + h * 0.77, z],
      [0.7 * w, d + h * 0.91, z],
      [0.48 * w, d + h * 0.98, z],
      [0.16 * w, k, z],
    ]
    return [
      ...half,
      ...half
        .slice()
        .reverse()
        .map(([x, y, z]): Point => [-x, y, z]),
    ]
  }
  const stations = frames.map(section)
  // A transverse fracture interrupts the plates amidships. Turn the
  // torn rims inward to a dark recess, keeping the collision skin closed.
  const split = frames.findIndex(([z]) => z === -2)
  const seam = stations[split]
  const tear = seam.map(([, y]) => ({
    offset: 0.29 * (random() - 0.5),
    width: 0.026 + Math.max(0, y - 2.1) * (0.036 + 0.04 * random()),
  }))
  const lip = (side: number, inset: number) =>
    seam.map(([x, y, z], j): Point => [
      x * (1 - 0.19 * inset),
      y - inset * Math.max(0, y - 2) * 0.18,
      z + tear[j].offset + side * tear[j].width,
    ])
  const plates = [...stations]
  plates.splice(split, 1, lip(-1, 0), lip(-1, 0.88), lip(1, 1), lip(1, 0))
  m.skin(plates, (i, j) => {
    if (i === split + 2) return 0x080f10
    if (i === split + 1 || i === split + 3) return iron
    return j === 13
      ? deck
      : j === 0 || j === 12
        ? steel
        : j === 1 || j === 11
          ? 0x404b47
          : [0x794633, 0x844633, 0x784332, 0x884e34][(i + 3 * j) % 4]
  })

  for (let i = 1; i < frames.length; i++) {
    const [z, w, d, k] = frames[i],
      [a, b, c, h] = frames[i - 1]
    const at = (t: number, side: number, lift: number): Point => [
      side * (b + (w - b) * t),
      c + (d - c) * t + lift,
      a + (z - a) * t,
    ]
    if (i > 3 && i < 19) {
      const start: Point = [0, h, a + (i === split + 1 ? 0.42 : 0)]
      const end: Point = [0, k, z - (i === split ? 0.42 : 0)]
      m.rod(iron, start, end, 0.083)
    }
    for (const side of sides) {
      m.rod(iron, at(0, side, 0), at(1, side, 0), 0.055)
      // Narrow bilge fins and intermittent raised seams across the plates.
      const j = side === 1 ? 3 : 10
      if (i >= 6 && i <= 15 && i !== split && i !== split + 1) {
        const p = stations[i - 1][j],
          q = stations[i][j]
        const edge = ([x, y, z]: Point): Point => [x + side * 0.21, y + 0.2, z]
        m.panel(p, q, edge(q), edge(p), iron)
        m.rod(rust, edge(p), edge(q), 0.039)
      }
      if (i > 3 && i < 17 && i !== split) {
        for (let n = 0; n < 6; n++) {
          const u = side === 1 ? n : 12 - n
          m.rod(iron, stations[i][u], stations[i][u + 1], 0.021)
        }
      }
      if (i < 3 || i > 16) continue
      const count = Math.ceil((z - a) / 1.04)
      for (let n = 0; n < count; n++) {
        const t = (n + 0.5) / count
        const [x, y, u] = at(t, side, 0.48)
        m.rod(iron, [x - side * 0.12, y, u], [x + side * 0.027, y, u], 0.12)
        m.rod(dark, [x, y, u], [x + side * 0.041, y, u], 0.091)
        if (random() < 0.23) continue
        const post = at(t, side, 0)
        const foot: Point = [x + side * (random() - 0.36) * 0.31, y - 0.87, u + random() * 0.16]
        m.rod(iron, post, foot, 0.022)
        if (n && random() < 0.78) m.rod(rust, foot, at(t - 1 / count, side, -0.39), 0.015)
      }
    }
  }

  // The screws are gone. Leave the three projecting shafts, collars,
  // angled bearing supports and the rudder silhouetted above the stern.
  for (const side of [-1, 0, 1]) {
    const x = side * 1.76,
      z = side ? -26 : -28.7,
      y = side ? 5.37 : 5.62
    m.rod(iron, [x * 0.84, 5.03, -14], [x, y, z], 0.143, true)
    m.rod(steel, [x, y, z + 0.54], [x, y, z - 0.08], 0.215, true)
    m.rod(iron, [x, y, z - 0.08], [x, y, z - 0.39], 0.107)
    for (const s of sides) {
      m.rod(steel, [x + s * 0.65, 3.12, z + 2.2], [x, y - 0.07, z + 1.25], 0.094, true)
    }
    m.rod(rust, [x, y - 0.07, z + 1.01], [x, y - 0.07, z + 1.55], 0.224, true)
  }
  m.skin(
    [
      [3, -31, -28.94, 0.17],
      [5.6, -31.35, -29.54, 0.12],
      [6.61, -31.29, -30.3, 0.055],
    ].map(([y, a, b, w]) => [
      [-w, y, a],
      [-w, y, b],
      [w, y, b],
      [w, y, a],
    ]),
    () => iron,
  )

  // Collapsed deckhouses support the hull clear of the bed amidships.
  // The last stretch under the stern is open to the ROV.
  for (const [z, w, h] of [
    [-13, 1.92, 2.25],
    [-6, 2.36, 2.1],
    [2, 2.12, 1.94],
    [9, 1.69, 1.72],
  ]) {
    m.box(steel, 0.26, 0.14, z, w * 2, 0.45, 5.8, true)
    m.box(iron, 0.42, h - 0.22, z, w * 2 + 0.52, 0.44, 6.1, true)
    for (const s of sides) {
      m.rod(rust, [s * 3.11, h - 0.04, z + 2], [s * 2.4, 0.09, z + 0.44], 0.091, true)
    }
  }
  m.scale(21.3 / 7.2, 3.1, 206 / 64)
  deckhouses(m, 'blucher')
  return m
}
