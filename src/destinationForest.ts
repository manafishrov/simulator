import * as T from 'three'
import { floorAt, randomSequence } from './terrain.ts'
import { Yard, type Point } from './yard.ts'

type Site = { x: number; z: number; bed: number }

// Branches are drawn in the same batch as their trunk. Tiny twigs yield
// to the ROV but the large, low whorls and exposed roots catch the tether.
export function spruceGrove(site: Site) {
  const m = new Yard(),
    random = randomSequence(584)
  const bark = 0x685039,
    bleached = 0xb09b75,
    moss = 0x6e7347
  function twig(start: Point, end: Point, r: number, tint: number) {
    const [x, y, z] = start,
      [u, , w] = end
    const dx = u - x,
      dz = w - z
    const n = r / Math.max(0.01, Math.hypot(dx, dz))
    m.face([x + n * dz, y, z - n * dx], [x - n * dz, y, z + n * dx], end, tint, false)
    m.face([x, y + r, z], [x, y - r, z], end, tint, false)
  }
  for (let i = 0; i < 42; i++) {
    const a = i * 2.399,
      r = 3 + 13 * Math.sqrt(i / 42)
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    if (Math.abs(x) < 1.71) continue
    const y = floorAt(site.x + x, site.z + z) - site.bed
    const h = 4.6 + random() * 9,
      width = 0.12 + random() * 0.29
    const lean = (random() - 0.5) * 1.16
    const trunk = (t: number): Point => [x + lean * t, y + t * h, z + 0.28 * Math.sin(t * 3.4)]
    const rings = [-0.098, 0.05, 0.54, 1].map((t) => {
      const [a, b, c] = trunk(t)
      const w = width * (1.11 - 0.92 * t)
      return Array.from({ length: 8 }, (_, j): Point => [
        a + w * Math.cos(0.7854 * j),
        b,
        c + w * Math.sin(0.7854 * j),
      ])
    })
    m.skin(rings, (level, j) => (level === 3 ? bleached : j % 3 ? bark : 0x826046))
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + lean
      m.rod(
        bark,
        trunk(0.095),
        [x + 1.15 * Math.cos(a), y - 0.11, z + 1.15 * Math.sin(a)],
        0.081,
        true,
      )
    }
    const n = Math.floor(h * 2.26)
    for (let j = 0; j < n; j++) {
      const t = 0.12 + (0.85 * j) / n,
        a = j * 2.4 + lean
      const length = (0.34 + random() * 1.42) * (1.24 - 0.79 * t)
      const [u, v, w] = trunk(t)
      const p = (s: number): Point => [
        u + s * length * Math.cos(a),
        v + s * (0.73 * s - 0.45) * length,
        w + s * length * Math.sin(a),
      ]
      const tint = t > 0.67 ? bleached : bark
      if (length > 0.85) m.rod(tint, p(0), p(0.56), 0.045, true)
      else twig(p(0), p(0.64), 0.046, tint)
      twig(p(0.56), p(1), 0.04, bleached)
      for (let k = 0; k < 6; k++) {
        const side = k % 2 ? 1 : -1,
          [b, c, d] = p(0.28 + 0.1 * k)
        const reach = (0.16 + random() * 0.35) * length
        twig(
          [b, c, d],
          [
            b + reach * Math.cos(a + side * 0.7),
            c - reach * 0.49,
            d + reach * Math.sin(a + side * 0.7),
          ],
          0.023,
          k % 3 ? bark : moss,
        )
      }
    }
  }
  return m
}

// Giant kelp has one long flexible stipe carrying many short, folded blades.
// Store blade width and height in UV for the existing moving kelp shader.
export function giantKelp(site: Site) {
  const random = randomSequence(173),
    colors: number[] = [],
    vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const tint = new T.Color()
  function strip(a: Point, b: Point, flex: number, first: boolean) {
    const i = vertices.length / 3
    vertices.push(...a, ...b)
    colors.push(tint.r * 0.65, tint.g * 0.7, tint.b * 0.73, tint.r, tint.g, tint.b)
    uv.push(-1, flex, 1, flex)
    if (!first) indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  for (let i = 0; i < 132; i++) {
    const radius = 4 + 16 * Math.sqrt(i / 132),
      angle = i * 2.4 + random() * 0.26
    const x = radius * Math.cos(angle),
      z = radius * Math.sin(angle)
    if (Math.abs(x) < 3 || Math.abs(z) < 3) continue
    const base = floorAt(site.x + x, site.z + z)
    const h = (-base - 0.94) * (0.32 + 0.68 * random() ** 0.54)
    const phase = random() * 6.28
    const reach = (random() - 0.5) * 2.4
    const stipe = (t: number): Point => [
      x + t * (reach + 0.49 * Math.sin(t * 9 + phase)),
      base + t * h - 0.16,
      z + t * 0.65 * Math.cos(t * 7 + phase),
    ]
    const sections = Math.floor(h * 1.65)
    for (let k = 0; k <= sections; k++) {
      const t = k / sections
      const [u, y, v] = stipe(t)
      tint.setRGB(0.23, 0.19, 0.04)
      strip([u - 0.023, y, v - 0.018], [u + 0.023, y, v + 0.018], t * 2.2, k === 0)
    }
    for (let k = 1; k <= sections; k++) {
      const t = k / sections
      const [u, y, v] = stipe(t)
      const a = k * 2.41 + phase,
        size = (0.61 + random() * 0.95) * (0.5 + 0.5 * t)
      const shade = 0.092 + random() * 0.16
      for (let j = 0; j <= 6; j++) {
        const f = j / 6
        const w =
          0.003 +
          size * Math.pow(Math.sin(Math.PI * f), 0.64) * (0.093 + 0.025 * Math.cos(17 * f + phase))
        const theta = a + f * 0.6
        const p = (side: number): Point => [
          u + size * f * Math.cos(theta) + side * w * Math.sin(theta),
          y + size * f * (0.98 - 0.85 * f) + side * w * Math.sin(9 * f + phase),
          v + size * f * Math.sin(theta) - side * w * Math.cos(theta),
        ]
        tint.setRGB(shade * (0.7 + 0.31 * f), shade * (0.67 + 0.53 * t), 0.016 + 0.03 * t)
        strip(p(-1), p(1), t * 2.2 + f * 0.31, j === 0)
      }
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape.translate(site.x, 0, site.z)
}
