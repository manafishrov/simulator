import * as T from 'three'
import { Yard, type Point } from './yard.ts'
import { randomSequence } from './terrain.ts'

const steel = 0x525b57,
  rust = 0xa1542b,
  soot = 0x262527,
  brass = 0xc59645
const yellow = 0xffba26,
  white = 0xe2e4d7,
  glass = 0x0e2530,
  red = 0xdb4d22
const sides = [-1, 1]

function lathe(profile: number[][], segments = 18) {
  return new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    segments,
  )
}

export function locomotives() {
  const m = new Yard()
  for (const x of [-1.68, 1.68]) {
    const z = x * 0.39
    m.box(rust, x, 1, z, 2.1, 0.29, 6.2, true)
    m.rod(steel, [x, 1.93, z - 1.97], [x, 1.93, z + 2.74], 0.77, true)
    for (let i = -2; i <= 3; i++)
      m.rod(rust, [x, 1.93, z + i * 0.85], [x, 1.93, z + i * 0.85 + 0.085], 0.81)
    m.rod(soot, [x, 1.93, z + 2.73], [x, 1.93, z + 2.83], 0.68)
    m.rod(brass, [x, 1.93, z + 2.83], [x, 1.93, z + 2.89], 0.21)
    m.part(
      lathe([
        [0.36, 0],
        [0.22, 0.16],
        [0.26, 0.57],
        [0.54, 1.18],
        [0.5, 1.36],
        [0.42, 1.36],
        [0.21, 0.58],
      ]),
      rust,
      [x, 2.6, z + 2.07],
      true,
    )
    m.part(
      lathe([
        [0.42, 0],
        [0.31, 0.18],
        [0.3, 0.55],
        [0.21, 0.69],
        [0, 0.73],
      ]),
      brass,
      [x, 2.55, z - 0.36],
    )
    // Brass bell on a yoke and the projecting oil headlamp.
    m.part(
      lathe([
        [0.17, 0],
        [0.21, 0.03],
        [0.139, 0.12],
        [0.105, 0.28],
        [0, 0.31],
      ]),
      brass,
      [x, 2.84, z + 0.79],
    )
    for (const k of [-1, 1])
      m.rod(steel, [x + 0.23 * k, 2.61, z + 0.79], [x + 0.23 * k, 3.19, z + 0.79], 0.031)
    m.rod(steel, [x - 0.23, 3.15, z + 0.79], [x + 0.23, 3.15, z + 0.79], 0.035)
    m.box(soot, x, 2.84, z + 2.75, 0.61, 0.61, 0.46, true)
    m.rod(brass, [x, 2.84, z + 2.98], [x, 2.84, z + 3.06], 0.263)
    m.rod(0xa6c2af, [x, 2.84, z + 3.06], [x, 2.84, z + 3.07], 0.216)
    m.box(steel, x, 1.89, z - 2.1, 2.2, 1.55, 1.68, true)
    for (const s of sides) {
      for (const end of [-2.91, -1.36])
        m.rod(rust, [x + s, 2.6, z + end], [x + s, 3.72, z + end], 0.066)
      for (const [axle, r] of [
        [-1.4, 0.79],
        [0.39, 0.79],
        [2.23, 0.46],
      ]) {
        const hub: Point = [x + s * 1.05, r + 0.28, z + axle]
        m.part(new T.TorusGeometry(r, 0.089, 5, 22).rotateY(Math.PI / 2), rust, hub, true)
        for (let i = 0; i < 6; i++) {
          const spoke = (k: number): Point => [
            hub[0],
            hub[1] + k * r * Math.cos(i * 0.524),
            hub[2] + k * r * Math.sin(i * 0.524),
          ]
          m.rod(steel, spoke(-1), spoke(1), 0.041)
        }
        m.rod(rust, [x, r + 0.28, z + axle], [x + s * 1.23, r + 0.28, z + axle], 0.164, true)
      }
      m.rod(brass, [x + s * 1.18, 0.88, z - 1.4], [x + s * 1.18, 0.88, z + 0.39], 0.078)
      m.rod(steel, [x + s * 0.91, 1.24, z + 2.97], [x + s * 0.98, 0.43, z + 3.65], 0.08)
    }
    for (let i = -5; i <= 5; i++)
      m.rod(rust, [x + i * 0.18, 1, z + 3], [x + i * 0.2, 0.44, z + 3.67], 0.041)
    if (x > 0) m.box(rust, x, 3.76, z - 2.1, 2.48, 0.12, 1.97, true)
  }
  m.box(steel, 0, 0.39, 0, 6, 0.2, 0.26, true)
  return m
}

export function reefBase() {
  const m = new Yard()
  m.box(steel, 0, 0.59, 0, 6, 0.75, 13, true)
  m.rod(yellow, [0, 3, -5], [0, 3, 5], 1.52, true)
  for (const s of sides) {
    m.part(new T.SphereGeometry(1.51, 20, 12).scale(1, 1, 0.46), white, [0, 3, s * 5], true)
    for (const z of [-4.8, -1.8, 1.8, 4.8]) {
      m.rod(steel, [0, 3, z], [0, 3, z + 0.13], 1.56)
      m.rod(steel, [s * 2.28, 0.81, z], [s * 0.89, 2.64, z], 0.13, true)
      m.rod(white, [s * 2.75, 1, z], [s * 2.75, 2.11, z], 0.04)
    }
    for (const z of [-3.2, 0, 3.2]) {
      m.rod(white, [s * 1.4, 3, z], [s * 1.65, 3, z], 0.58)
      m.rod(glass, [s * 1.65, 3, z], [s * 1.68, 3, z], 0.45)
      for (let i = 0; i < 12; i++)
        m.part(new T.IcosahedronGeometry(0.036), steel, [
          s * 1.66,
          3 + 0.517 * Math.cos(i * 0.524),
          z + 0.517 * Math.sin(i * 0.524),
        ])
    }
    m.rod(white, [s * 2.75, 2.1, -4.8], [s * 2.75, 2.1, 4.8], 0.056)
    m.rod(steel, [s * 0.59, 4.56, -3.5], [s * 0.59, 4.56, 3.5], 0.22)
    m.rod(red, [s * 0.59, 4.57, -0.41], [s * 0.59, 4.57, 0.41], 0.23)
    m.rod(white, [0, 3, s * 5.4], [0, 3, s * 5.76], 0.89)
    m.rod(glass, [0, 3, s * 5.76], [0, 3, s * 5.83], 0.64)
  }
  for (let i = 0; i < 10; i++)
    m.rod(steel, [-0.42, 1.1 + i * 0.36, 5.98], [0.42, 1.1 + i * 0.36, 5.98], 0.046)
  for (const s of sides) m.rod(white, [s * 0.42, 0.8, 5.98], [s * 0.42, 4.96, 5.98], 0.05)
  return m
}

// Old Curon has painted dials and empty arched openings. The bells were
// taken out before the valley was flooded.
export function campanile() {
  const m = new Yard(),
    stone = 0xb4997c,
    rim = 0xd7be97,
    slate = 0x524945
  m.box(stone, 0, 7.14, 0, 4, 14.28, 4, true)
  for (const h of [1, 14.28, 17.26]) m.box(0x756252, 0, h, 0, 4.2, 0.13, 4.2, true)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const point = (x: number, y: number, z: number): Point => [
      x * Math.cos(a) + z * Math.sin(a),
      y,
      z * Math.cos(a) - x * Math.sin(a),
    ]
    const block = (
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => m.box(color, ...point(x, y, z), i % 2 ? d : w, h, i % 2 ? w : d)
    for (const h of [4.4, 8.8, 11.2]) block(soot, 0, h, 2.01, 0.19, 0.63, 0.04)
    // Faded ochre surrounds and hour divisions, with no working hands.
    block(0x8d7771, 0, 13, 2.015, 2.37, 2.37, 0.04)
    const dial = (r: number, angle: number, d: number) =>
      point(r * Math.sin(angle), 13 + r * Math.cos(angle), d)
    for (const [n, r, c] of [
      [0, 1.17, rim],
      [1, 1.11, 0x965633],
      [2, 1.06, 0xe9cfa4],
      [3, 0.79, 0xab7752],
      [4, 0.75, rim],
    ]) {
      m.rod(c, point(0, 13, 2.036 + n * 0.01), point(0, 13, 2.046 + n * 0.01), r)
    }
    for (let j = 0; j < 12; j++) {
      const angle = (j * Math.PI) / 6
      m.rod(0x65463b, dial(0.85, angle, 2.07), dial(1.01, angle, 2.07), 0.032)
      m.rod(0xb07646, dial(0.11, angle, 2.09), dial(0.73, angle, 2.09), 0.014)
    }
    m.box(stone, ...point(1.49, 15.76, 1.49), 1.02, 2.94, 1.02, true)
    block(stone, 0, 16.95, 1.72, 2, 0.55, 0.56)
    const bays = i % 2 ? 2 : 3,
      pitch = 1.96 / bays
    for (let j = 0; j < bays; j++) {
      const x = -0.98 + (j + 0.5) * pitch,
        r = pitch * 0.5 - 0.068
      if (j) {
        m.rod(
          rim,
          point(x - pitch * 0.5, 14.34, 1.78),
          point(x - pitch * 0.5, 16.25, 1.78),
          0.086,
          true,
        )
        block(stone, x - pitch * 0.5, 16.21, 1.78, 0.25, 0.17, 0.43)
      }
      for (let k = 0; k < 9; k++) {
        const edge = (t: number, d: number) =>
          point(x + r * Math.cos((t * Math.PI) / 9), 16.25 + r * Math.sin((t * Math.PI) / 9), d)
        const lintel = (t: number) => point(x + pitch * 0.5 * Math.cos((t * Math.PI) / 9), 16.79, 2)
        m.panel(edge(k, 2), edge(k + 1, 2), lintel(k + 1), lintel(k), stone)
        m.panel(edge(k, 1.44), edge(k + 1, 1.44), edge(k + 1, 2), edge(k, 2), 0x776047)
      }
    }
    m.rod(slate, point(2.16, 17.31, 2.16), [0, 23.6, 0], 0.042)
  }
  m.part(new T.ConeGeometry(3.06, 6.3, 4).rotateY(Math.PI / 4), slate, [0, 20.45, 0], true)
  m.rod(steel, [0, 23.5, 0], [0, 25.34, 0], 0.044, true)
  m.part(new T.SphereGeometry(0.128), brass, [0, 24.35, 0])
  m.rod(steel, [-0.32, 25, 0], [0.32, 25, 0], 0.038)
  // Remains of the nave and a flight of steps leading up from the silt.
  for (const s of sides)
    for (let i = 0; i < 6; i++) {
      const h = 1.4 + 0.83 * Math.sin(i * 2 + s) + 0.68 * (i % 3)
      m.box(stone, s * 3.9, h / 2, i * 1.44 - 3.8, 0.72, h, 1.4, true)
    }
  for (let i = 0; i < 6; i++)
    m.box(rim, 0, 0.17 + i * 0.16, 4.55 - 0.41 * i, 3.5, 0.34 + i * 0.32, 0.42, true)
  return m
}

export function submersible() {
  const m = new Yard()
  m.box(steel, 0, 0.57, 0, 2.4, 0.36, 5.5, true)
  m.box(white, 0, 1.46, -0.84, 2.34, 1.58, 3.62, true)
  m.part(new T.SphereGeometry(1.24, 24, 16), white, [0, 1.78, 1.08], true)
  m.part(new T.CylinderGeometry(0.59, 0.94, 1, 12), red, [0, 2.94, 0.44], true)
  m.rod(white, [0, 3.4, 0.44], [0, 3.58, 0.44], 0.61)
  m.rod(steel, [0.33, 3.51, 0.42], [0.33, 4.37, 0.42], 0.041)
  m.box(yellow, 0, 0.88, 2.71, 2.4, 0.22, 1.35, true)
  for (const s of sides) {
    m.rod(steel, [s * 0.46, 1.92, 2], [s * 0.68, 1.95, 2.29], 0.33)
    m.rod(glass, [s * 0.68, 1.95, 2.29], [s * 0.71, 1.95, 2.33], 0.237)
    m.rod(steel, [s * 1.29, 1.44, 0.03], [s * 1.29, 1.44, -1.33], 0.41, true)
    m.rod(soot, [s * 1.29, 1.44, 0.04], [s * 1.29, 1.44, 0.08], 0.35)
    const elbow: Point = [s * 1.46, 1.97, 2.42],
      wrist: Point = [s * 0.73, 1.4, 3.18]
    m.rod(yellow, [s * 0.96, 1.16, 1.6], elbow, 0.117, true)
    m.rod(steel, elbow, wrist, 0.088, true)
    for (const k of sides) m.rod(steel, wrist, [wrist[0] + k * 0.14, 1.12, 3.3], 0.043)
    for (let j = 0; j < 3; j++)
      m.rod(white, [s * (0.3 + 0.31 * j), 0.98, 2.7], [s * (0.3 + 0.31 * j), 1.21, 2.7], 0.12)
  }
  return m
}

export function temple() {
  const m = new Yard(),
    stone = 0xbb9169,
    granite = 0x90634f,
    rng = randomSequence(235)
  m.box(stone, 0, 0.47, 0, 10.7, 0.56, 5, true)
  for (const s of sides) {
    const x = s * 2.31
    m.box(granite, x, 1, 0, 1.95, 0.59, 2.28, true)
    m.box(granite, x, 3, -0.44, 0.75, 3.66, 0.58, true)
    for (const side of sides) {
      m.rod(stone, [x + side * 0.24, 1.28, -side * 0.24], [x + side * 0.24, 2.57, 0], 0.214, true)
      m.box(stone, x + side * 0.24, 1.42, 0.21 - side * 0.24, 0.42, 0.25, 0.88)
      m.rod(granite, [x + side * 0.65, 4.11, 0], [x + side * 0.59, 2.61, 0.19], 0.176, true)
    }
    const torso = lathe([
      [0.52, 0],
      [0.6, 0.46],
      [0.46, 1],
      [0.74, 1.68],
      [0.63, 1.9],
      [0.25, 2.06],
      [0.27, 2.4],
    ]).scale(1, 1, 0.66)
    m.part(torso, granite, [x, 2.36, 0], true)
    m.part(new T.SphereGeometry(0.52, 14, 10).scale(0.86, 1.19, 1), stone, [x, 4.97, 0], true)
    m.part(
      lathe([
        [0.52, 0],
        [0.55, 0.3],
        [s > 0 ? 0.28 : 0.65, 1.07],
        [0, 1.25],
      ]),
      granite,
      [x, 5.23, 0],
      true,
    )
    m.box(stone, x, 4.89, 0.5, 0.105, 0.24, 0.15)
    for (const k of sides) m.box(steel, x + k * 0.18, 5.01, 0.465, 0.163, 0.039, 0.047)
    m.box(granite, x, 4.7, 0.47, 0.24, 0.05, 0.072)
    for (let i = 0; i < (s > 0 ? 4 : 7); i++)
      m.rod(stone, [s * 4.6, 0.7 + i * 0.68, -1.35], [s * 4.6, 1.35 + i * 0.68, -1.35], 0.58)
  }
  for (let j = 0; j < 21; j++)
    m.part(
      new T.BoxGeometry(0.38 + rng(), 0.22 + rng() * 0.53, 0.64).rotateY(3 * rng()),
      stone,
      [(rng() - 0.5) * 10, 0.49, 2.2 + rng() * 1.65],
      true,
    )
  return m
}

// FIU's ten-metre discus supports a deck 1.5 m above the waterline.
// The umbilical runs down to the service manifold on the lab roof.
export function lifeSupport(depth: number) {
  const m = new Yard()
  m.part(
    lathe(
      [
        [0, -1.5],
        [2.7, -1.27],
        [4.98, -0.31],
        [5, 1.28],
        [4.94, 1.5],
        [0, 1.5],
      ],
      48,
    ),
    yellow,
    [0, 0, 0],
    true,
  )
  const rim = (i: number, h: number): Point => [
    4.86 * Math.cos((i * Math.PI) / 12),
    h,
    4.86 * Math.sin((i * Math.PI) / 12),
  ]
  for (let i = 0; i < 24; i++) {
    m.rod(white, rim(i, 1.5), rim(i, 2.54), 0.041)
    for (const h of [1.98, 2.54]) m.rod(white, rim(i, h), rim(i + 1, h), 0.032)
    m.rod(soot, rim(i, 0.33), rim(i + 1, 0.33), 0.19)
  }
  for (const s of sides) {
    m.box(white, 2.7 * s, 2.19, 0, 1.67, 1.38, 3.5)
    for (let j = 0; j < 7; j++) m.box(steel, 3.54 * s, 1.85 + j * 0.12, 0, 0.04, 0.055, 2.8)
    for (const k of sides) {
      const corner = (h: number, t = s): Point => [t * (1.06 - 0.08 * h), h, k * (1.06 - 0.08 * h)]
      m.rod(yellow, corner(1.5), corner(9.5), 0.088)
      for (let i = 0; i < 5; i++) {
        const h = 1.5 + i * 1.6
        m.rod(yellow, corner(h), corner(h + 1.6, -s), 0.038)
        m.rod(yellow, corner(h), corner(h, -s), 0.052)
      }
    }
  }
  for (const x of [-1.28, 0, 1.28]) {
    for (const [y, c] of [
      [3.71, white],
      [3.76, 0x233954],
    ]) {
      m.part(new T.BoxGeometry(y > 3.72 ? 1.18 : 1.26, 0.07, 1.84).rotateX(0.42), c, [x, y, 2.25])
    }
    m.rod(steel, [x, 1.5, 2.25], [x, 3.72, 2.25], 0.06)
  }
  m.box(yellow, 0, 9.44, 0, 1.18, 0.15, 1.18)
  m.rod(white, [0, 9.5, 0], [0, 11.03, 0], 0.046)
  m.rod(red, [0, 9.52, 0], [0, 9.77, 0], 0.15)
  const umbilical = (t: number): Point => [
    1.35 * Math.sin(t * Math.PI),
    -1.38 + t * (depth + 1.38 + 4.43),
    -0.71 * Math.sin(t * Math.PI),
  ]
  for (let j = 0; j < 16; j++)
    m.rod(j % 4 ? soot : yellow, umbilical(j / 16), umbilical((j + 1) / 16), 0.123, true)
  m.box(steel, 0, depth + 4.48, 0, 1.43, 0.43, 0.76, true)
  return m
}

// Partly buried Cuvieronius remains on the talus. The long tusks curve
// up from the paired sockets, with dark helical bands of worn enamel.
export function gomphothere() {
  const m = new Yard(),
    bone = 0xe5cea2,
    enamel = 0xb39065
  const lump = (p: Point, x: number, y: number, z: number) =>
    m.part(new T.IcosahedronGeometry(1, 2).scale(x, y, z), bone, p, true)
  const rng = randomSequence(1481)
  const skull = new T.IcosahedronGeometry(1, 5)
  const p = skull.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const orbit = Math.exp(-28 * ((Math.abs(x) - 0.84) ** 2 + (y - 0.06) ** 2 + (z - 0.5) ** 2))
    const nasal = Math.exp(-13 * (x * x + (z - 0.8) ** 2 + (y - 0.56) ** 2))
    const r =
      1 - 0.48 * orbit - 0.43 * nasal + 0.033 * Math.sin(11 * y + 7 * z) * Math.cos(14 * x - 6 * z)
    p.setXYZ(i, x * r * (0.45 + 0.11 * y), y * r * 0.5, z * r * 0.52)
  }
  m.part(skull, bone, [0, 0.77, 0.54], true)
  lump([0, 0.47, 0.02], 0.205, 0.158, 0.128)
  lump([0, 0.53, 0.85], 0.39, 0.28, 0.46)
  for (const s of sides) {
    lump([s * 0.38, 0.66, 0.81], 0.21, 0.22, 0.31)
    lump([s * 0.27, 0.57, 1.03], 0.18, 0.21, 0.33)
    m.rod(bone, [s * 0.49, 0.57, 0.85], [s * 0.43, 0.69, 0.35], 0.072)
    m.rod(bone, [s * 0.43, 0.69, 0.35], [s * 0.32, 0.83, 0.31], 0.08)
    m.part(new T.SphereGeometry(0.085, 9, 7), 0x765b40, [s * 0.25, 0.79, 0.69])
    const tusk = (t: number): Point => [
      s * (0.27 + 0.43 * t - 0.09 * t * t),
      0.58 - 0.59 * t + 0.79 * t * t,
      1.17 + 1.54 * t,
    ]
    for (let i = 0; i < 16; i++) {
      const a = i / 16,
        b = a + 1 / 16
      const start = new T.Vector3(...tusk(a)),
        end = new T.Vector3(...tusk(b))
      const radius = (t: number) => 0.115 * (1 - t * t) + 0.006
      const segment = new T.CylinderGeometry(
        radius(b),
        radius(a),
        start.distanceTo(end) + 0.004,
        10,
      )
      segment.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          end.clone().sub(start).normalize(),
        ),
      )
      m.part(segment, bone, start.lerp(end, 0.5).toArray(), true)
      const stripe = (t: number): Point => {
        const [x, y, z] = tusk(t)
        return [x + s * radius(t) * Math.cos(6 * t), y + radius(t) * Math.sin(6 * t), z]
      }
      m.rod(enamel, stripe(a), stripe(b), 0.012)
    }
    for (let i = 0; i < 7; i++) {
      const width = 0.55 + 0.26 * rng(),
        offset = 0.11 * rng(),
        arc = 1.51 + 1.38 * rng()
      const rib = (t: number): Point => [
        s * (0.05 + width * Math.sin(arc * t)),
        0.35 + 0.16 * Math.sin(3 * t + i),
        -0.22 - i * 0.183 - 0.31 * t + offset,
      ]
      for (let j = 0; j < 7; j++) m.rod(bone, rib(j / 7), rib((j + 1) / 7), 0.038)
    }
    const hip: Point = [s * 1.07, 0.4, -0.91],
      knee: Point = [s * 1.44, 0.43, s > 0 ? -1.89 : 0.07]
    m.rod(bone, hip, knee, 0.09, true)
    lump(hip, 0.16, 0.15, 0.17)
    lump(knee, 0.19, 0.13, 0.16)
  }
  for (let i = 0; i < 12; i++) {
    const x = 0.14 * Math.sin(0.42 * i) + 0.08 * rng(),
      z = -0.15 - i * 0.17
    lump([x, 0.37, z], 0.115, 0.11, 0.075)
    m.rod(bone, [x, 0.4, z], [x + 0.04, 0.55 + 0.13 * rng(), z - 0.046], 0.044)
    m.rod(bone, [x - 0.17, 0.43, z], [x + 0.17, 0.43, z], 0.039)
  }
  for (let i = 0; i < 125; i++) {
    const a = rng() * Math.PI * 2,
      r = 0.7 + 1.87 * rng(),
      size = 0.019 + 0.13 * rng() ** 3
    m.part(new T.IcosahedronGeometry(size).scale(1.4, 0.75, 1), i % 4 ? 0x806f52 : enamel, [
      Math.sin(a) * r,
      0.34,
      Math.cos(a) * r,
    ])
  }
  return m
}
