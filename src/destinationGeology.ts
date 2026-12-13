import * as T from 'three'
import { randomSequence } from './terrain.ts'
import { Yard, type Point } from './yard.ts'

const sides = [-1, 1]

// Deep polygonal joints and tilted tops distinguish the cooled flow from
// the rounded volcanic outcrops elsewhere on the shelf.
export function basalt() {
  const m = new Yard(),
    random = randomSequence(7018)
  for (let row = -11; row <= 11; row++) {
    const z = row * 1.32
    const axis = 1.52 * Math.sin(z * 0.25)
    for (const side of sides)
      for (let i = 0; i < 6; i++) {
        const x = axis + side * (3.24 + i * 1.51 + (row % 2 ? 0.74 : 0))
        const height =
          (3.5 + 10 * Math.exp(-0.083 * (i - 2) ** 2)) *
          (0.84 + 0.24 * Math.sin(z * 0.42 + side)) *
          (0.58 + 0.5 * random())
        const radius = 0.85 + random() * 0.1
        const incline = 0.067 * Math.sin(z * 0.21)
        const ring = (t: number, r: number) =>
          Array.from({ length: 6 }, (_, j): Point => {
            const a = ((j + 0.5) * Math.PI) / 3
            return [
              x + Math.sin(a) * radius * r + incline * height * t,
              -0.86 + (height + 0.19 * Math.sin(a + z)) * t,
              z + Math.cos(a) * radius * r + 0.036 * height * t,
            ]
          })
        const shade = [0x615a50, 0x4b4848, 0x66625a, 0x3d4041][Math.floor(random() * 4)]
        m.skin([ring(0, 1), ring(0.977, 0.98), ring(1, 0.88)], (n, j) =>
          n === 2 && j % 2 ? 0x827963 : shade,
        )
      }
  }
  // A fan of fallen columns reaches the foot of the ravine.
  for (let i = 0; i < 28; i++) {
    const z = random() * 23 - 11
    const x = (i % 2 ? 1 : -1) * (2.3 + random() * 2.7) + 1.52 * Math.sin(z * 0.25)
    const size = 0.24 + random() * 0.38
    m.part(
      new T.CylinderGeometry(size, size, 1 + random() * 2.8, 6)
        .rotateX(1.4 + random() * 0.35)
        .rotateY(random() - 0.5),
      0x464342,
      [x, 0.21, z],
      true,
    )
  }
  return m
}

export function quarry() {
  const m = new Yard(),
    random = randomSequence(7019)
  // Pale saw cuts form staggered benches. Breaks in the first two courses
  // make a gently rising exit to the west for a pilot following the floor.
  for (const s of sides)
    for (const crossed of [false, true]) {
      for (let tier = 0; tier < 4; tier++) {
        const h = 3.4 * (tier + 1),
          offset = 9.6 + tier * 2.38
        const span = offset + (crossed ? 1.24 : -1.24)
        for (let a = -span; a < span - 0.01;) {
          const b = Math.min(span, a + 2.7 + random() * 3.5)
          const width = b - a - 0.032
          const along = (a + b) / 2,
            across = s * (offset + 0.32 * random())
          const top = h + random() * 0.4 - 0.23
          const tint = [0xe2d8b9, 0xc5cec5, 0xaaa898, 0xc1baa1][Math.floor(random() * 4)]
          if (crossed || s > 0 || tier >= 2 || Math.abs(along) > 2.6) {
            m.box(
              tint,
              crossed ? along : across,
              top - 2.77,
              crossed ? across : along,
              crossed ? width : 2.56,
              5.54,
              crossed ? 2.56 : width,
              true,
            )
            // Vertical channels left by splitting the stone.
            for (let d = a + 0.22; d < b - 0.08; d += 0.43) {
              const x = crossed ? d : across - s * 1.284,
                z = crossed ? across - s * 1.284 : d
              const y = top - 1.63 + random() * 0.41
              const dx = crossed ? 0.035 : 0,
                dz = crossed ? 0 : 0.035
              const base = 2 * y - top
              m.panel(
                [x, base, z],
                [x + dx, base, z + dz],
                [x + dx, top, z + dz],
                [x, top, z],
                0x726d63,
                false,
              )
            }
          }
          a = b
        }
      }
    }
  for (let i = 0; i < 24; i++) {
    const z = Math.sin(i * 2.4),
      x = Math.cos(i * 2.4)
    const a = 6.2 / Math.max(Math.abs(x), Math.abs(z))
    m.part(
      new T.BoxGeometry(0.46 + random() * 1.5, 0.32 + random(), 0.67 + random())
        .rotateY(random() * 2)
        .rotateX(random() * 0.6),
      0xc9c1aa,
      [x * a, 0.09, z * a],
      true,
    )
  }
  return m
}

// The drum, flanged wheels and tipped cylinder make small inspection
// targets that can be approached below the surrounding benches.
export function winch() {
  const m = new Yard(),
    rust = 0x934521,
    iron = 0x443d31,
    black = 0x152123
  for (const side of sides) {
    m.box(iron, side * 1.14, 0.13, 0, 0.31, 0.48, 2, true)
    for (const foot of sides)
      m.rod(rust, [side * 1.14, 0.27, foot * 0.93], [side * 1.14, 1.62, 0], 0.093, true)
    m.rod(iron, [side * 0.81, 1.41, 0], [side * 0.91, 1.41, 0], 0.86, true)
    m.rod(rust, [side * 0.92, 1.41, 0], [side * 1.28, 1.41, 0], 0.17, true)
  }
  m.rod(rust, [-0.86, 1.41, 0], [0.86, 1.41, 0], 0.58, true)
  for (let i = 0; i < 21; i++) {
    m.part(new T.TorusGeometry(0.59, 0.034, 4, 16).rotateY(Math.PI / 2), iron, [
      -0.72 + 0.072 * i,
      1.41,
      0,
    ])
  }
  m.rod(iron, [0.63, 1.41, 0.58], [1.54, 0.26, 2.2], 0.034)
  m.rod(iron, [1.54, 0.26, 2.2], [6.22, 0.25, 3.1], 0.034)
  // Dive vest, cylinder, hose loop and a mismatched pair of fins.
  m.box(black, -0.41, 0.26, 1.63, 0.57, 0.27, 0.74, true)
  m.rod(0xffcc46, [-0.41, 0.45, 1.26], [-0.41, 0.45, 1.99], 0.119, true)
  for (const z of [1.42, 1.86]) m.rod(black, [-0.41, 0.45, z], [-0.41, 0.45, z + 0.05], 0.13)
  m.rod(0xb3bbad, [-0.41, 0.45, 1.99], [-0.41, 0.45, 2.11], 0.04)
  m.part(
    new T.TorusGeometry(0.25, 0.016, 5, 20).scale(1.13, 0.92, 1).rotateX(-0.81),
    black,
    [-0.18, 0.3, 2.09],
  )
  for (const s of sides) {
    const a = 0.32 * s - 0.54
    m.part(new T.BoxGeometry(0.164, 0.042, 0.59).rotateY(a), 0x38b5b0, [
      0.49 + s * 0.19,
      0.16,
      1.94,
    ])
    m.part(new T.SphereGeometry(1, 9, 6).scale(0.085, 0.067, 0.13).rotateY(a), black, [
      0.49 + s * 0.19 + 0.24 * Math.sin(a),
      0.19,
      1.94 + 0.24 * Math.cos(a),
    ])
  }
  return m
}

// A grounded berg with a tunnel melted through the keel. Sweep the walls
// and roof together so both the visible folds and the contact shell share
// each rib. The ceiling splits above the central chamber into a skylight.
export function iceCavern() {
  const m = new Yard(),
    random = randomSequence(752)
  const ice = 0x669fc2,
    clean = 0xc0edf5,
    blue = 0x2666a0
  const ribs = Array.from({ length: 41 }, (_, i) => {
    const z = i * 1.16 - 23.2
    const neck = Math.sin(z * 0.31)
    const centre = 1.85 * neck
    const vault = Math.exp(-(z * z) / 66)
    const mouth = Math.min(1, (Math.abs(z) / 22) ** 6)
    const split = 2.25 * Math.max(0, 1 - (z / 4.64) ** 2)
    const roof = 18.4 + 5.7 * vault + 1.9 * mouth + 1.05 * Math.cos(z * 0.67)
    const top = 28.2 + 0.52 * Math.sin(z * 0.53)
    return { z, centre, vault, mouth, split, roof, top }
  })
  for (const side of sides) {
    const sections = ribs.map(({ z, centre, vault, mouth, split, roof, top }) => {
      const width = 4.9 + 4 * vault + 2 * mouth + 0.83 * Math.sin(z * 0.68 + side)
      const p = (x: number, y: number): Point => [centre + x * side, y, z]
      const edge = 15 + 1.58 * Math.cos(z * 0.31 + side) - mouth * 4
      const furrow = random() * 0.85
      return [
        p(width - 1.72, -1),
        p(width + 0.4, 3.1 + furrow),
        p(width - 0.68, 6.4 + furrow),
        p(width + 0.37, 10.7),
        p(width, 14.4 + furrow),
        p(0.83 * width, roof - 2.46),
        p(0.52 * width, roof - 0.53 - furrow),
        p(split, roof),
        p(split, top),
        p(edge * 0.56, top + 0.48 + furrow),
        p(edge, top - 1.8),
        p(edge + 1.17, 22 + furrow),
        p(edge - 1.8, 17.4),
        p(edge, 10.4),
        p(edge - 1.2, 3.5),
        p(edge - 3, -1),
      ]
    })
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i]
      for (let j = 0; j < a.length - 1; j++) {
        if (j === 7 && ribs[i - 1].split === 0 && ribs[i].split === 0) continue
        m.panel(a[j], a[j + 1], b[j + 1], b[j], j === 7 || j === 8 ? clean : j < 5 ? blue : ice)
      }
    }
    // Separate wall and roof fans keep the concave portal open.
    for (const ring of [sections[0], sections.at(-1)!]) {
      for (let j = 0; j < 7; j++) {
        const k = ring.length - 1 - j
        m.panel(ring[j], ring[j + 1], ring[k - 1], ring[k], j % 2 ? clean : ice)
      }
    }
    for (let i = 0; i < 55; i++) {
      const { z, centre, vault, mouth, roof } = ribs[1 + Math.floor(random() * 39)]
      const reach = 3.1 + 1.85 * vault + 1.4 * mouth + random() * 0.53
      const length = 2.6 + random() ** 2 * 5.5
      const r = 0.065 + random() * 0.27
      const shape = new T.CylinderGeometry(r, 0.022, length, 6).rotateZ(
        side * (random() - 0.5) * 0.18,
      )
      m.part(shape, clean, [centre + reach * side, roof - 1.24 - length * 0.3, z], r > 0.105)
    }
  }
  return m
}
