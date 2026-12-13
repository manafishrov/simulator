import * as T from 'three'
import { floorAt, shaftDistance } from './terrain.ts'
import type { WreckContacts } from './contacts.ts'
import type { Point } from './yard.ts'

export const lakeLevel = -92
export const traverse: Point[] = [
  [37, -39, -6],
  [37, -54, -6],
  [32, -58, -13],
  [34, -63, -20],
  [42, -68, -23],
  [49, -71, -20],
  [53, -77, -16],
  [59, -83, -18],
  [65, -88, -23],
  [73, -82, -24],
  [80, -76, -19],
  [82, -69, -12],
  [76, -62, -6],
  [76, -47, -6],
]
export const bypass: Point[] = [
  [37, -54, -6],
  [42, -59, 1],
  [42, -63, 8],
  [49, -67, 13],
  [57, -71, 10],
  [61, -72, 4],
  [68, -68, 3],
  [76, -62, -6],
]

const left = 22,
  north = -38,
  width = 73,
  rows = 63
const bed = new Float32Array(width * rows)
const roof = new Float32Array(bed.length)
const cap = new Float32Array(bed.length)
const mouths = new Uint8Array(bed.length)
const { clamp, smoothstep } = T.MathUtils
const cuts = [traverse.slice(1, -1), bypass].flatMap((path) =>
  path.slice(1).map((end, i) => [path[i], end]),
)
const halls = [
  [37, -54, -6, 6, 6, 7],
  [42, -68, -23, 10, 9, 11],
  [65, -86, -23, 12, 10, 12],
  [76, -62, -6, 6, 6, 7],
  [53, -69, 12, 9, 7, 8],
]

for (let j = 0; j < rows; j++)
  for (let i = 0; i < width; i++) {
    const x = left + i,
      z = north + j,
      k = i + j * width
    const n =
      Math.sin(x * 0.67 + z * 0.32) +
      0.68 * Math.cos(z * 0.85 - x * 0.24) +
      0.4 * Math.sin(1.9 * x + 1.48 * z)
    const stone = 0.46 * Math.sin(x * 2.3 + z * 0.9) + 0.34 * Math.cos(1.8 * z - x * 1.28)
    let low = Infinity,
      high = -Infinity,
      nearest = Infinity,
      axis = -65
    function carve(y: number, d: number, r: number) {
      if (d < nearest) {
        nearest = d
        axis = y
      }
      if (d >= 1) return
      const half = r * Math.sqrt(1 - d)
      low = Math.min(low, y - half)
      high = Math.max(high, y + half)
    }
    for (const [[a, h, b], [c, l, e]] of cuts) {
      const dx = c - a,
        dz = e - b
      const u = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1)
      const radius = 3.35 + 0.46 * n + 0.32 * stone
      carve(
        h + (l - h) * u,
        ((x - a - u * dx) ** 2 + (z - b - u * dz) ** 2) / radius ** 2,
        3.15 + 0.36 * n,
      )
    }
    for (const [a, h, b, w, d, r] of halls)
      carve(h, ((x - a) / (w + 0.59 * n)) ** 2 + ((z - b) / (d + 0.54 * stone)) ** 2, r)
    const top = (cap[k] = floorAt(x, z))
    if (low === Infinity) {
      bed[k] = roof[k] = axis
      continue
    }
    const rim = shaftDistance(x, z) + 0.32 * n
    const rock = smoothstep(rim, 3.3, 5.9)
    mouths[k] = Number(rock === 0)
    roof[k] = top + rock * (Math.min(top - 1, high + 0.76 * n + stone) - top)
    const shelf = 1 - smoothstep(Math.abs(low - lakeLevel), 0.4, 3.2)
    bed[k] = Math.min(
      roof[k],
      low + 0.43 * n + 0.38 * stone + shelf * ((lakeLevel - low) * 0.76 + 0.32),
    )
  }

function sample(field: Float32Array | Uint8Array, x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    a = x - i,
    b = z - j
  const k = i - left + (j - north) * width
  return a + b <= 1
    ? field[k] * (1 - a - b) + field[k + 1] * a + field[k + width] * b
    : field[k + width + 1] * (a + b - 1) + field[k + width] * (1 - a) + field[k + 1] * (1 - b)
}

export function inLowerCave(x: number, y: number, z: number) {
  return (
    y < -37 &&
    x >= left &&
    x < left + width - 1 &&
    z >= north &&
    z < north + rows - 1 &&
    (sample(mouths, x, z) > 0.99999 || y < (sample(cap, x, z) + sample(roof, x, z)) * 0.5)
  )
}

export function brineAt(x: number, y: number, z: number) {
  if (y >= lakeLevel + 0.3 || Math.abs(x - 65) > 13 || Math.abs(z + 23) > 11) return 0
  return smoothstep(lakeLevel - y, -0.3, 0.55)
}

export function bottomAt(x: number, y: number, z: number) {
  return inLowerCave(x, y, z) ? sample(bed, x, z) : floorAt(x, z)
}

export function insideBed(x: number, y: number, z: number) {
  if (!inLowerCave(x, y, z)) return y < floorAt(x, z)
  return y < sample(bed, x, z) || (sample(mouths, x, z) < 0.99999 && y > sample(roof, x, z))
}

export function cutShafts(floor: T.PlaneGeometry) {
  const position = floor.attributes.position
  const index = floor.index!
  const hole = (i: number) => {
    const x = position.getX(i) - left,
      z = position.getZ(i) - north
    return x >= 0 && x < width && z >= 0 && z < rows && mouths[x + z * width]
  }
  const faces: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2)
    if (!hole(a) || !hole(b) || !hole(c)) faces.push(a, b, c)
  }
  floor.setIndex(faces)
}

export function lowerSpan(x: number, z: number) {
  return { low: sample(bed, x, z), high: sample(roof, x, z) }
}

export function lowerRock(contacts: WreckContacts) {
  const shape = new T.BufferGeometry()
  const p: number[] = [],
    colors: number[] = [],
    faces: number[] = []
  for (const field of [bed, roof]) {
    const base = p.length / 3
    function triangle(a: number, b: number, c: number) {
      if (roof[a] === bed[a] && roof[b] === bed[b] && roof[c] === bed[c]) return
      if (field === roof && mouths[a] && mouths[b] && mouths[c]) return
      faces.push(base + a, base + (field === bed ? b : c), base + (field === bed ? c : b))
    }
    for (let k = 0; k < field.length; k++) {
      const i = k % width,
        j = Math.floor(k / width),
        y = field[k]
      p.push(left + i, y, north + j)
      const shade = (field === bed ? 0.46 : 0.29) + 0.08 * Math.sin(y * 3.4 + 0.34 * i + 0.68 * j)
      colors.push(shade, shade * 0.89, shade * 0.76)
      if (i === width - 1 || j === rows - 1) continue
      triangle(k, k + width, k + 1)
      triangle(k + width + 1, k + 1, k + width)
    }
  }
  shape.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  contacts.add(shape.toNonIndexed())
  return shape
}
