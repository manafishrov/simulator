import * as T from 'three'
import { Yard, type Point } from './yard.ts'
import { randomSequence } from './terrain.ts'

const grey = 0x697570,
  cream = 0xf6e5bd,
  slate = 0x283437,
  pine = 0x9c7047,
  oak = 0x604332
const iron = 0x4e3d32,
  rust = 0x9a502c,
  rope = 0xb5a579,
  rubber = 0x192421
const sides = [-1, 1]

// Wall panels stop at the jambs. Decorative battens use the same cutouts
// so there is no hidden glass or collision plane across an opening.
export function cabin(red: number) {
  const m = new Yard()
  const wide = 2.5,
    long = 3.5,
    floor = 1.55,
    eave = 4.3
  m.box(oak, 0, floor - 0.1, 0, 5.1, 0.2, 7.1, true)
  for (let i = 0; i < 22; i++)
    m.box(i % 3 ? pine : 0x835c41, -2.39 + i * 0.227, floor, 0.0, 0.219, 0.024, 7)
  function wall(side: number, front: boolean) {
    const span = front ? wide : long
    const at = (
      u: number,
      v: number,
      a: number,
      w: number,
      h: number,
      d: number,
      tint: number,
      solid = false,
    ) => {
      if (front) m.box(tint, u, v, side * (long + a), w, h, d, solid)
      else m.box(tint, side * (wide + a), v, u, d, h, w, solid)
    }
    const panels = (a: number, b: number, y: number, top: number) => {
      if (b - a < 0.02 || top - y < 0.02) return
      at((a + b) / 2, (y + top) / 2, 0, b - a, top - y, 0.135, red, true)
      const count = Math.ceil((b - a) / 0.22)
      const batten = (u: number, v: number): Point =>
        front ? [u, v, side * (long + 0.076)] : [side * (wide + 0.076), v, u]
      for (let i = 0; i < count; i++) {
        const u = a + ((b - a) * i) / count
        m.panel(
          batten(u, y),
          batten(u + 0.034, y),
          batten(u + 0.034, top),
          batten(u, top),
          red === 0xd28b27 ? 0xaa6518 : 0x8c231a,
          false,
        )
      }
    }
    const openings = front
      ? [
          [-1.69, -0.69, 2.4, 3.65],
          [-0.52, 0.52, side > 0 ? floor : 2.4, 3.65],
          [0.69, 1.69, 2.4, 3.65],
        ]
      : [
          [-2.77, -1.57, 2.4, 3.65],
          [-0.6, 0.6, 2.4, 3.65],
          [1.57, 2.77, 2.4, 3.65],
        ]
    let last = -span
    for (const [a, b, y, top] of openings) {
      panels(last, a, floor, eave)
      panels(a, b, floor, y)
      panels(a, b, top, eave)
      for (const s of sides) {
        at(s < 0 ? a : b, (y + top) / 2, 0.023, 0.1, top - y + 0.18, 0.28, cream, true)
        at((a + b) / 2, s < 0 ? y : top, 0.023, b - a, 0.1, 0.28, cream, true)
      }
      last = b
    }
    panels(last, span, floor, eave)
    for (const s of sides) at(s * span, 2.94, 0.034, 0.17, 2.82, 0.24, cream)
    at(0, 4.28, 0.08, 2 * span, 0.15, 0.15, cream)
  }
  for (const s of sides) {
    wall(s, true)
    wall(s, false)
    const z = s * long
    m.face([-wide, eave, z], [wide, eave, z], [0, 5.94, z], red)
    m.rod(cream, [-2.8, 4.13, z + s * 0.26], [0, 6, z + s * 0.26], 0.104)
    m.rod(cream, [2.8, 4.13, z + s * 0.26], [0, 6, z + s * 0.26], 0.104)
    m.part(new T.BoxGeometry(3.41, 0.16, 7.45).rotateZ(-s * 0.58), slate, [s * 1.39, 5.07, 0], true)
    for (let i = 0; i < 12; i++)
      m.rod(0x47504b, [0, 6.06, -3.61 + i * 0.65], [s * 2.8, 4.23, -3.61 + i * 0.65], 0.034)
    // Mooring piles and a landing outside each door.
    for (const z of [-3.12, 0.1, 3.12, 5])
      m.rod(oak, [s * 2.11, -0.38, z], [s * 2.11, z > 4 ? 2.12 : floor, z], 0.136, true)
    m.rod(pine, [s * 2.11, 0.1, -3.1], [s * 2.11, floor, 3.13], 0.091, true)
    // A pair of bunks, low enough to leave a clear window above.
    m.box(oak, s * 1.94, 1.76, -1.86, 0.93, 0.4, 2.13, true)
    m.box(0xaaac88, s * 1.94, 2.01, -1.86, 0.88, 0.16, 2.04, true)
    m.box(cream, s * 1.94, 2.14, -2.57, 0.72, 0.13, 0.37)
    m.box(0x354948, s * 1.94, 2.12, -1.32, 0.89, 0.105, 0.94)
  }
  for (let i = 0; i < 9; i++)
    m.box(i % 3 ? pine : oak, 0, floor - 0.08, 3.62 + i * 0.19, 5, 0.16, 0.181, true)
  m.box(iron, -1.1, 5.28, -1.55, 0.52, 2.08, 0.6, true)
  m.box(slate, -1.1, 6.33, -1.55, 0.67, 0.12, 0.78)
  m.box(rubber, -1.1, 6.41, -1.55, 0.38, 0.05, 0.43)
  // Iron stove, flue, a kettle and a folding table with two enamel cups.
  m.box(slate, -1.11, 1.99, 1.45, 0.61, 0.85, 0.58, true)
  m.rod(iron, [-1.11, 2.4, 1.55], [-1.11, 4.35, 1.55], 0.088, true)
  m.rod(iron, [-1.11, 4.35, 1.55], [-1.11, 4.35, -1.55], 0.088, true)
  m.rod(iron, [-1.11, 4.35, -1.55], [-1.11, 5.47, -1.55], 0.088, true)
  m.part(new T.SphereGeometry(0.14, 10, 6), grey, [-1.1, 2.51, 1.31])
  m.part(new T.TorusGeometry(0.1, 0.014, 4, 12), slate, [-1.1, 2.65, 1.31])
  m.box(pine, 1.54, 2.26, 1.36, 0.87, 0.09, 1.55, true)
  for (const s of sides) {
    for (const t of sides)
      m.box(oak, 1.54 + s * 0.33, 1.89, 1.36 + t * 0.66, 0.076, 0.7, 0.076, true)
    m.rod(cream, [1.49, 2.31, 1.36 + s * 0.43], [1.49, 2.43, 1.36 + s * 0.43], 0.054)
    m.rod(0x462c1d, [1.49, 2.43, 1.36 + s * 0.43], [1.49, 2.433, 1.36 + s * 0.43], 0.047)
  }
  return m
}

export function fishingBoat() {
  const m = new Yard()
  const frames = [
    [-4.8, 0.64],
    [-4, 1.33],
    [-2, 1.67],
    [1.2, 1.67],
    [3, 1.34],
    [4.1, 0.71],
    [4.83, 0.025],
  ]
  const rail = (z: number) => 1.85 + 0.018 * z * z
  m.skin(
    frames.map(([z, w]) => [
      [-w, rail(z), z],
      [-w, 1.38, z],
      [-0.84 * w, 0.55, z],
      [-0.21 * w, 0.03, z],
      [0.21 * w, 0.03, z],
      [0.84 * w, 0.55, z],
      [w, 1.38, z],
      [w, rail(z), z],
    ]),
    (_, j) =>
      j === 7 ? pine : j === 0 || j === 6 ? cream : j === 1 || j === 5 ? 0x256b7c : 0x933424,
  )
  for (const s of sides) {
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = frames[i - 1],
        [z, w] = frames[i]
      m.rod(oak, [s * b, rail(a), a], [s * w, rail(z), z], 0.07)
    }
    m.box(cream, s * 1.01, 2.3, 1.11, 0.1, 0.89, 2.32, true)
    m.box(cream, 0, 2.3, 1.11 + s * 1.11, 2.05, 0.89, 0.1, true)
    for (const t of sides) m.box(oak, s * 1.01, 3.22, 1.11 + t * 1.11, 0.1, 1.05, 0.1, true)
    m.rod(iron, [s * 1.44, 1.83, -3.2], [s * 1.02, 4.65, -3.63], 0.081, true)
  }
  m.box(cream, 0, 3.8, 1.11, 2.37, 0.18, 2.71, true)
  m.rod(iron, [0, 3.89, 1.6], [0.18, 5.33, 1.54], 0.046)
  m.rod(iron, [-1.02, 4.65, -3.63], [1.02, 4.65, -3.63], 0.075, true)
  m.rod(rust, [-0.85, 2.35, -2], [0.85, 2.35, -2], 0.44, true)
  // A scrap of net gathered on the gantry fans out to a weighted footrope.
  const thread = (u: number, v: number): Point => [
    -0.92 + u * 1.7 + v * (2.92 + u * 1.7) + 0.21 * Math.sin(6 * v + 2 * u),
    4.65 * (1 - v) + 0.22 * Math.sin(v * 6) * Math.sin(u * 3.14) + 0.12 * v,
    -3.63 + v * (3.43 * u + 1.43) + 0.26 * Math.sin(v * 8 + u * 2),
  ]
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j < 12; j++) {
      const a = i / 12,
        b = j / 12,
        c = (j + 1) / 12
      if (i === 0 || i === 12 || i === 6) m.rod(rope, thread(a, b), thread(a, c), 0.02)
      else
        m.panel(
          thread(a, b),
          thread(a, c),
          thread(a + 0.006, c),
          thread(a + 0.006, b),
          0x65724a,
          false,
        )
      if (i === 12) m.rod(iron, thread(b, a), thread(c, a), 0.024)
      else
        m.panel(
          thread(b, a),
          thread(c, a),
          thread(c, a + 0.003),
          thread(b, a + 0.003),
          0x788163,
          false,
        )
      if (i === 0 && j % 2 === 0) m.part(new T.SphereGeometry(0.084, 8, 5), 0xe97028, thread(b, a))
    }
  return m
}

export function bridge() {
  const m = new Yard()
  // The two failed road sections slope toward the centre from their piers.
  for (const side of sides) {
    for (const x of [8, 16]) {
      m.box(grey, side * x, 3, 0, 1.19, 6.53, 5.44, true)
      m.box(0x8a8874, side * x, 6.26, 0, 1.76, 0.64, 6.03, true)
    }
    for (const [a, b, y, h] of [
      [8, 21, 6.82, 6.82],
      [0.86, 8, side > 0 ? 2.7 : 0.91, 6.64],
    ]) {
      const w = Math.hypot(b - a, h - y)
      const slope = Math.atan2(h - y, b - a) * side
      const plank = (
        dy: number,
        z: number,
        height: number,
        depth: number,
        color: number,
        solid = false,
      ) => {
        const shape = new T.BoxGeometry(w, height, depth).rotateZ(slope)
        m.part(shape, color, [(side * (a + b)) / 2, (y + h) / 2 + dy, z], solid)
      }
      plank(0, 0, 0.51, 5.8, 0x4c5251, true)
      for (const s of sides) {
        plank(-0.46, 2.5 * s, 0.57, 0.36, iron, true)
        plank(0.41, 2.73 * s, 0.22, 0.32, cream)
        plank(0.27, 0.085 * s, 0.018, 0.076, 0xbba34a)
        for (let i = 0; i < 6; i++) {
          const t = i / 6,
            end = (i + 1) / 6
          const edge = (u: number, v: number): Point => [
            side * (a + u * (b - a)),
            y + u * (h - y) + v,
            s * 2.75,
          ]
          m.rod(rust, edge(t, 0.36), edge(t, 1.47), 0.067, true)
          if (a > 1 || i > 1) m.rod(iron, edge(t, 1.46), edge(end, 1.46), 0.068, true)
        }
      }
    }
  }
  return m
}

export function estateCar() {
  const m = new Yard(),
    red = 0xba4327
  m.skin(
    [
      [-2.22, 0.76, 0.93],
      [-2.04, 0.91, 0.98],
      [0.98, 0.91, 0.93],
      [2.04, 0.86, 0.78],
      [2.22, 0.72, 0.69],
    ].map(([z, w, h]) => [
      [-w, h, z],
      [-w, 0.39, z],
      [-w * 0.78, 0.28, z],
      [w * 0.78, 0.28, z],
      [w, 0.39, z],
      [w, h, z],
    ]),
    () => red,
  )
  m.box(red, 0, 1.57, -0.48, 1.68, 0.099, 2.86, true)
  for (const s of sides) {
    for (const z of [-1.44, 1.43]) {
      m.part(
        new T.TorusGeometry(0.247, 0.102, 7, 18).rotateY(Math.PI / 2),
        rubber,
        [s * 0.826, 0.41, z],
        true,
      )
      m.rod(grey, [s * 0.86, 0.41, z], [s * 0.95, 0.41, z], 0.173)
    }
    for (const z of [-1.91, -0.61, 0.88])
      m.rod(red, [s * 0.88, 0.9, z + (z > 0 ? 0.38 : -0.05)], [s * 0.8, 1.56, z], 0.064, true)
    m.rod(cream, [s * 0.54, 0.65, 2.17], [s * 0.54, 0.65, 2.25], 0.113)
    m.box(0xe36624, s * 0.73, 0.79, -2.22, 0.22, 0.26, 0.065)
    m.box(grey, 0, 0.43, s * 2.23, 1.76, 0.13, 0.18, true)
    m.box(rubber, s * 0.46, 1.086, -0.07, 0.58, 0.41, 0.18, true)
    m.box(rubber, s * 0.46, 1.33, -0.07, 0.34, 0.17, 0.12)
  }
  m.box(slate, 0, 0.67, 2.216, 0.77, 0.23, 0.064)
  for (let i = -4; i <= 4; i++) m.box(grey, i * 0.087, 0.67, 2.256, 0.026, 0.22, 0.026)
  m.part(new T.TorusGeometry(0.156, 0.017, 5, 16).rotateX(-0.41), rubber, [-0.46, 1.12, 0.62])
  return m
}

export function hulk(seed: number, length: number, beam: number) {
  const random = randomSequence(seed),
    m = new Yard()
  const frame = (t: number, s: number): Point => {
    const width = Math.pow(Math.max(0, 1 - t * t), 0.63)
    const y = 0.31 + (0.8 + width * 1.6) * s ** 4 + 0.46 * t * t
    return [s * width * beam * 0.5, y, t * length * 0.5]
  }
  const n = Math.round(length / 1.12)
  for (let i = 0; i < n; i++) {
    const a = (2 * i) / n - 1,
      b = (2 * (i + 1)) / n - 1
    for (const s of sides) {
      const broken = random() > 0.34 ? 5 : 3
      for (let j = 0; j < broken; j++) {
        const p = (s * j) / 5,
          q = (s * (j + 1)) / 5
        m.rod(j > 2 ? pine : oak, frame(a, p), frame(a, q), 0.095, true)
        if (random() < 0.49) continue
        m.panel(
          frame(a, p),
          frame(a, q),
          frame(b, q),
          frame(b, p),
          random() > 0.5 ? 0x774427 : 0x967055,
        )
      }
      if (s === 1 && i % 5 === 1) m.rod(iron, frame(a, 0.86), frame(a, -0.86), 0.088, true)
    }
  }
  m.box(oak, 0, 0.53, 0, 0.43, 0.54, length, true)
  for (const s of sides)
    m.rod(oak, [0, 0.38, s * length * 0.48], [0.06, 3.2, s * length * 0.51], 0.188, true)
  for (let i = 0; i < 9; i++) m.box(iron, 0, 0.82, -4 + i * 0.97, 0.68, 0.072, 0.12)
  const x = beam * 0.16
  m.rod(rust, [-x, 1.14, 1], [x, 1.14, 1], 0.87, true)
  for (const s of sides) {
    m.rod(iron, [s * x, 1.14, 1], [s * (x + 0.16), 1.14, 1], 0.91, true)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      m.rod(
        slate,
        [s * (x + 0.15), 1.14 + 0.65 * Math.cos(a), 1 + 0.65 * Math.sin(a)],
        [s * (x + 0.18), 1.14 + 0.65 * Math.cos(a), 1 + 0.65 * Math.sin(a)],
        0.087,
      )
    }
  }
  return m
}
