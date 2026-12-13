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
    for (let i = -2; i <= 3; i++) m.rod(rust, [x, 1.93, z + i * 0.85], [x, 1.93, z + i * 0.85 + 0.085], 0.81)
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
    m.box(steel, x, 1.89, z - 2.1, 2.2, 1.55, 1.68, true)
    for (const s of sides) {
      for (const end of [-2.91, -1.36]) m.rod(rust, [x + s, 2.6, z + end], [x + s, 3.72, z + end], 0.066)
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
    for (let i = -5; i <= 5; i++) m.rod(rust, [x + i * 0.18, 1, z + 3], [x + i * 0.2, 0.44, z + 3.67], 0.041)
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
  for (let i = 0; i < 10; i++) m.rod(steel, [-0.42, 1.1 + i * 0.36, 5.98], [0.42, 1.1 + i * 0.36, 5.98], 0.046)
  for (const s of sides) m.rod(white, [s * 0.42, 0.8, 5.98], [s * 0.42, 4.96, 5.98], 0.05)
  return m
}

// The belfry is open on all four sides. Each arch is a row of wedge stones.
export function campanile() {
  const m = new Yard(),
    stone = 0xbba584,
    rim = 0xe6d7b3
  m.box(stone, 0, 6.1, 0, 4, 12.2, 4, true)
  for (const h of [1, 6, 10.8, 12.25, 15.72, 16]) m.box(rim, 0, h, 0, 4.45, 0.24, 4.45, true)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const point = (x: number, y: number, z: number): Point => [
      x * Math.cos(a) + z * Math.sin(a),
      y,
      z * Math.cos(a) - x * Math.sin(a),
    ]
    m.box(stone, ...point(1.61, 14, 1.61), 0.85, 3.6, 0.85, true)
    for (const h of [4.4, 8.8])
      m.box(soot, ...point(0, h, 2.01), i % 2 ? 0.04 : 0.44, 1.48, i % 2 ? 0.44 : 0.04)
    for (let j = 0; j < 15; j++) {
      const block = (k: number, r: number, d: number) =>
        point(r * Math.cos((k * Math.PI) / 15), 14 + r * Math.sin((k * Math.PI) / 15), d)
      for (const d of [1.5, 2.05])
        m.panel(
          block(j, 1.15, d),
          block(j + 1, 1.15, d),
          block(j + 1, 1.59, d),
          block(j, 1.59, d),
          j % 2 ? stone : rim,
        )
      m.panel(
        block(j, 1.15, 1.5),
        block(j + 1, 1.15, 1.5),
        block(j + 1, 1.15, 2.05),
        block(j, 1.15, 2.05),
        stone,
      )
    }
    m.rod(rim, point(2.28, 16, 2.28), [0, 20.4, 0], 0.075)
  }
  m.rod(steel, [0, 14.9, 0], [0, 16, 0], 0.11, true)
  m.part(
    lathe([
      [0.01, 0.02],
      [0.81, 0],
      [0.85, 0.1],
      [0.58, 0.31],
      [0.45, 1],
      [0.3, 1.16],
      [0, 1.2],
    ]),
    brass,
    [0, 13.72, 0],
    true,
  )
  m.rod(brass, [0, 13.38, 0], [0, 14, 0], 0.09)
  m.part(new T.ConeGeometry(3.23, 4.4, 4).rotateY(Math.PI / 4), 0x9d4430, [0, 18.2, 0], true)
  m.rod(steel, [0, 20.3, 0], [0, 21.25, 0], 0.046)
  m.rod(steel, [-0.32, 20.93, 0], [0.32, 20.93, 0], 0.046)
  // Remains of the nave and a flight of steps leading up from the silt.
  for (const s of sides)
    for (let i = 0; i < 6; i++) {
      const h = 1.4 + 0.83 * Math.sin(i * 2 + s) + 0.68 * (i % 3)
      m.box(stone, s * 3.9, h / 2, i * 1.44 - 3.8, 0.72, h, 1.4, true)
    }
  for (let i = 0; i < 6; i++) m.box(rim, 0, 0.17 + i * 0.16, 4.55 - 0.41 * i, 3.5, 0.34 + i * 0.32, 0.42, true)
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
