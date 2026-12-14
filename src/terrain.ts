import { destinationBed, nearDestination } from './destinationSites.ts'
import { bathymetry, references } from './atlas.ts'

function smooth(t: number) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

const valleys = [
  [
    [-240, 195, 54, 92],
    [-125, 195, 33, 85],
    [-30, 191, 32, 81],
    [56, 196, 44, 91],
  ],
  [
    [-270, -208, 67, 73],
    [-268, -54, 69, 70],
    [-266, 33, 65, 93],
    [-265, 106, 62, 78],
    [-240, 195, 54, 92],
  ],
  [
    [-86, -350, 94, 82],
    [-61, -282, 85, 111],
    [-42, -251, 88, 94],
    [-17, -208, 75, 96],
    [-9, -181, 79, 97.8],
    [12, -158, 59, 87],
    [-22, -104, 46, 71],
    [-6, -55, 54, 68],
    [-55, -24, 31, 47],
    [-75, 23, 46, 63],
    [-48, 64, 54, 76],
    [19, 88, 40, 55],
    [46, 142, 34, 74],
    [56, 196, 57, 94],
    [123, 298, 93, 88],
  ],
  [
    [-370, 82, 81, 91],
    [-266, 33, 65, 93],
    [-224, 24, 54, 96],
    [-182, 39, 39, 81],
    [-133, 23, 28, 55],
    [-99, 31, 32, 51],
    [-75, 23, 38, 63],
  ],
  [
    [-280, -276, 59, 85],
    [-220, -183, 52, 69],
    [-185, -141, 48, 63],
    [-143, -114, 35, 57],
    [-106, -56, 28, 56],
    [-90, -39, 24, 47],
    [-55, -24, 31, 47],
  ],
  [
    [-218, 30, 28, 67],
    [-201, -26, 21, 39],
    [-217, -65, 11, 19],
  ],
  [
    [-45, 67, 26, 56],
    [-103, 89, 20, 32],
    [-120, 128, 12, 12],
  ],
  [
    [-20, -110, 31, 55],
    [17, -85, 18, 37],
    [39, -83, 14, 26],
    [64, -58, 12, 24],
    [74, -46, 9, 21],
  ],
  [
    [46, 34, 10, 17],
    [39, 56, 15, 26],
    [16, 86, 24, 46],
  ],
  [
    [119, -2, 11, 21],
    [144, 10, 16, 32],
    [136, 49, 23, 43],
    [177, 82, 34, 55],
    [260, 89, 57, 71],
  ],
]
const reaches = valleys.flatMap((path) =>
  path.slice(1).map(([x, z, width, depth], i) => {
    const [a, b, w, d] = path[i],
      u = x - a,
      v = z - b,
      margin = Math.max(width, w)
    return {
      a,
      b,
      w,
      d,
      u,
      v,
      dw: width - w,
      dd: depth - d,
      length2: u * u + v * v,
      left: Math.min(x, a) - margin,
      right: Math.max(x, a) + margin,
      north: Math.min(z, b) - margin,
      south: Math.max(z, b) + margin,
    }
  }),
)

export const headland = { x: 14, z: -50, width: 110, depth: 90, step: 0.5 }
export const reefSites = [
  { id: 'espelho', x: -81, y: -9, z: -76, radius: 6 },
  { id: 'molasses', x: 98, y: -12, z: -76, radius: 6 },
] as const

function valleyFloor(x: number, z: number, shelf: number, terrace: number) {
  const u =
    x +
    6 * Math.sin(0.061 * z + 0.026 * x) +
    2.7 * Math.sin(0.14 * z - 0.084 * x) +
    0.86 * Math.cos(0.41 * z + 0.21 * x)
  const v =
    z +
    5 * Math.cos(0.054 * x - 0.033 * z) +
    2.2 * Math.sin(0.12 * x + 0.11 * z) +
    0.8 * Math.sin(0.27 * z - 0.29 * x)
  let bottom = shelf
  for (const r of reaches) {
    if (u < r.left || u > r.right || v < r.north || v > r.south) continue
    const dx = u - r.a,
      dz = v - r.b
    const t = Math.max(0, Math.min(1, (dx * r.u + dz * r.v) / r.length2))
    const across = Math.sqrt((dx - t * r.u) ** 2 + (dz - t * r.v) ** 2) / (r.w + t * r.dw)
    const lip = 0.07 * smooth((1 - across) * 3.6)
    const wall = smooth((0.75 - across) * 2.2)
    const cut = terrace * (lip + 0.93 * wall) + (1 - terrace) * smooth((1 - across) * 1.24)
    bottom = Math.min(bottom, shelf + cut * (-r.d - t * r.dd - shelf))
  }
  return bottom
}

function grain(i: number, j: number) {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return (n ^ (n >>> 16)) / 2147483648
}
function relief(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    a = smooth(x - i),
    b = smooth(z - j)
  return (
    (1 - b) * ((1 - a) * grain(i, j) + a * grain(i + 1, j)) +
    b * ((1 - a) * grain(i, j + 1) + a * grain(i + 1, j + 1))
  )
}

function bed(x: number, z: number, preserveDepth = false) {
  const shelf = smooth((-z - 5) / 41)
  const east = smooth((x - 9) / 31)
  const trench = smooth(1 - ((x - 64) / 22) ** 2 - ((z + 24) / 16) ** 2)
  const bank = x + 1.9 * Math.sin(z * 0.21)
  const sand =
    0.61 * relief(0.09 * x + 0.04 * z, 0.12 * z - 0.06 * x) +
    0.29 * relief(0.16 * x, 0.29 * z) +
    0.11 * relief(0.52 * x, 0.43 * z)
  const bankRelief =
    smooth((-x - 98) / 66) *
    (4.2 * relief(0.024 * x + 0.01 * z, 0.019 * z - 0.007 * x) +
      1.8 * relief(0.049 * x, 0.048 * z) -
      4.8)
  const shelfFloor =
    -8.55 -
    8.6 * shelf +
    (1.1 - 1.1 * Math.exp(-bank * bank * 0.024)) * (1 - east) -
    east * (7 - 6 * shelf + 2 * Math.sin(x * 0.14) + 1.3 * Math.cos(z * 0.22)) -
    7 * trench -
    bathymetry(x, z) +
    bankRelief
  let margin = Math.max(
    headland.x - x,
    x - headland.x - headland.width,
    headland.z - z,
    z - headland.z - headland.depth,
  )
  for (const reef of reefSites) {
    margin = Math.min(margin, Math.sqrt((x - reef.x) ** 2 + (z - reef.z) ** 2) - reef.radius - 6)
  }
  const terrace = preserveDepth ? 0 : smooth(margin / 18)
  const cut = valleyFloor(
    x,
    z,
    shelfFloor + Math.max(0, -shelfFloor - 12) * 0.72 * terrace,
    terrace,
  )
  const spit =
    smooth((z + 41) / 24) * smooth((x + 30) / 23) * smooth((37 - x) / 18) * smooth((32 - z) / 25)
  let bottom = cut + spit * (shelfFloor - cut)
  const bankAt = (a: number, b: number, w: number, d: number, y: number) => {
    const weight = smooth(1.36 - ((x - a) / w) ** 2 - ((z - b) / d) ** 2)
    bottom += weight * (y - bottom)
  }
  if (z > 70) {
    bankAt(-9, 166, 27, 46, -10.35)
    bankAt(-85, 134, 43, 29, -5.7)
  }
  if (x < -50) {
    bankAt(-174, -31, 24, 43, -6.2)
    bankAt(-91, -126, 27, 34, -7.8)
  }
  if (x > 16 && x < 58 && z > -47 && z < 36) {
    const hollow = (a: number, b: number, w: number, d: number, depth: number) => {
      const rim = 1.27 - ((x - a) / w) ** 2 - ((z - b) / d) ** 2 + 0.11 * relief(x * 0.22, z * 0.18)
      bottom += Math.min(0, -depth - bottom) * smooth(rim * 1.45)
    }
    hollow(37, -5, 15, 14, 43)
    hollow(46, -5, 10, 5, 40)
    hollow(31, -29, 12, 12, 29)
    const bank = smooth(2.1 - ((x - 31) / 10) ** 2 - ((z + 30) / 9) ** 2)
    bottom += Math.max(0, -29 + 6 * smooth((-z - 29) / 8) - bottom) * bank
    hollow(32, -18, 6, 14, 22)
    hollow(32, 19, 11, 12, 18)
    hollow(35, 9, 6, 11, 16)
  }
  if (x > 27 && x < 107 && z > -32 && z < 22) {
    const rift = (a: number, b: number, w: number, d: number) =>
      smooth(1.34 - ((x - a) / w) ** 2 - ((z - b) / d) ** 2 + 0.09 * relief(x * 0.24, z * 0.21))
    const pit = rift(80, -5, 15, 15)
    const fossil = rift(57, -4, 11, 10)
    const passage = rift(68, -5, 23, 7)
    bottom += Math.min(0, (-51 - bottom) * pit, (-46 - bottom) * fossil, (-39 - bottom) * passage)
    bottom += 20 * rift(83, -4, 5.5, 4.8)
  }
  return destinationBed(x, z, Math.min(-6.1, bottom + sand))
}

const sites = [
  { id: 'thunderhawk', x: 107, z: 69, yaw: 0.72, list: 0, length: 12.4, beam: 8.8, range: 8 },
  { id: 'kystbas', x: -24, z: -20, yaw: -0.86, list: -0.13, length: 15.21, beam: 5.15, range: 10 },
  { id: 'kraft', x: -99, z: -49, yaw: 1.1, list: 0.24, length: 14.27, beam: 3.95, range: 9 },
  {
    id: 'sunderland',
    x: -6,
    z: -55,
    yaw: -0.18,
    list: -0.039,
    length: 26.01,
    beam: 34.39,
    range: 20,
  },
  { id: 'kyrenia', x: 73, z: 103, yaw: 0.63, list: 0.04, length: 14, beam: 4.2, range: 9 },
  {
    id: 'ishpeming',
    x: -173,
    z: -26,
    yaw: 0.41,
    list: -0.03,
    length: 47.85,
    beam: 7.92,
    range: 26,
  },
  { id: 'alpena', x: -65, z: 119, yaw: 1.24, list: 0.13, length: 21.8, beam: 5.18, range: 13 },
  { id: 'marine', x: -93, z: 146, yaw: -0.88, list: -0.04, length: 31, beam: 8.53, range: 18 },
  { id: 'uluburun', x: 140, z: 56, yaw: -0.27, list: 0.12, length: 5, beam: 3.6, range: 3.5 },
  { id: 'whale', x: -17, z: -208, yaw: 1.36, list: -0.06, length: 12, beam: 3, range: 7 },
  { id: 'vents', x: 30, z: -178, yaw: 0.12, list: 0, length: 5, beam: 4, range: 4 },
  { id: 'fossil', x: 57, z: -4, yaw: -0.9, list: 0.04, length: 5, beam: 4, range: 3.8 },
  { id: 'locomotives', x: -178, z: 75, yaw: -0.76, list: -0.04, length: 8, beam: 7, range: 6 },
  { id: 'aquarius', x: 81, z: -95, yaw: 1.12, list: 0, length: 14, beam: 7, range: 8 },
  { id: 'curon', x: -6, z: 166, yaw: 0.33, list: 0, length: 10, beam: 10, range: 7 },
  { id: 'alvin', x: -224, z: 24, yaw: 0.57, list: 0, length: 7, beam: 4, range: 5 },
  { id: 'heracleion', x: -91, z: -127, yaw: 0.39, list: -0.045, length: 8, beam: 11, range: 7 },
  {
    id: 'titanic',
    x: 60,
    z: 168,
    y: -95,
    yaw: 0.48,
    list: -0.041,
    length: 129,
    beam: 28.2,
    range: 67,
  },
  { id: 'canoe', x: 87, z: 16, yaw: 1.17, list: -0.08, length: 1.6, beam: 0.8, range: 2 },
  {
    id: 'oriskany',
    x: -268,
    z: -54,
    y: -69,
    yaw: 0.015,
    list: 0.035,
    length: 277.7,
    beam: 59,
    range: 143,
  },
  {
    id: 'blucher',
    x: -130,
    z: 195,
    y: -85.4,
    grade: 0.051,
    yaw: -1.55,
    list: -0.067,
    length: 206,
    beam: 21.3,
    range: 105,
  },
] as const
export const wrecks = sites.map((s) => ({
  grade: 0,
  y: bed(s.x, s.z, true) - 0.32,
  ...s,
  name: references[s.id][0],
}))

export function wreckBed(s: (typeof wrecks)[number], along: number) {
  return s.y - s.grade * Math.max(-s.length / 2, Math.min(s.length / 2, along))
}

export function shaftDistance(x: number, z: number) {
  return Math.hypot(Math.min(Math.abs(x - 37), Math.abs(x - 76)), z + 6)
}

function sediment(x: number, z: number) {
  const y = bed(x, z)
  if (z > -12 && z < 0 && x > 31 && x < 82) {
    const d = shaftDistance(x, z)
    if (d < 5.5) return y - 3.4 * smooth((5.5 - d) / 3.7)
  }
  for (const s of wrecks) {
    const dx = x - s.x,
      dz = z - s.z
    const margin = Math.min(34, 5 + s.range * 0.55)
    if (Math.abs(dx) > s.range + margin || Math.abs(dz) > s.range + margin) continue
    const across = Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) - s.beam * 0.5
    const along = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)
    const blend = smooth(
      1 - Math.hypot(Math.max(0, across), Math.max(0, Math.abs(along) - s.length * 0.5)) / margin,
    )
    if (blend) return y + (wreckBed(s, along) + 0.32 - y) * blend
  }
  return y
}

const heights = new Float32Array(720 * 720)
function vertex(x: number, z: number) {
  if (x < -400 || x >= 320 || z < -360 || z >= 360) return sediment(x, z)
  const i = x + 400 + (z + 360) * 720
  return heights[i] || (heights[i] = Math.fround(sediment(x, z)))
}

export function floorAt(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    a = x - i,
    b = z - j
  if (!a && !b) return vertex(i, j)
  const right = vertex(i + 1, j),
    back = vertex(i, j + 1)
  return a + b <= 1
    ? vertex(i, j) * (1 - a - b) + right * a + back * b
    : vertex(i + 1, j + 1) * (a + b - 1) + back * (1 - a) + right * (1 - b)
}

export const surveyLines = [
  { top: [99, -4, 60], base: [102, 65] },
  { top: [-13, -3.3, -189], base: [-14, -199] },
  { top: [-18, -5, -14], base: [-21, -17] },
  { top: [-92, -4, -43], base: [-95, -46] },
  { top: [-217, -3, 16], base: [-221, 20] },
  { top: [34, -6, -169], base: [33, -174] },
  { top: [133, -4, 50], base: [137, 53] },
  { top: [69, -4, 94], base: [70, 99] },
  { top: [37, -4, 108], base: [42, 106] },
  { top: [-114, -4, 178], base: [-116, 182] },
  { top: [-232, -3.8, -51], base: [-235, -50] },
] as const

export function inFootprint(s: (typeof wrecks)[number], x: number, z: number, padding = 0) {
  const dx = x - s.x,
    dz = z - s.z
  if (dx * dx + dz * dz >= (s.range + padding) ** 2) return false
  if (s.length < 100) return true
  return (
    Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) < s.beam * 0.5 + padding &&
    Math.abs(dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) < s.length * 0.5 + padding
  )
}

export function nearWreck(x: number, z: number) {
  return wrecks.some((s) => inFootprint(s, x, z)) || nearDestination(x, z)
}

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function rockRadius(x: number, y: number, z: number) {
  const relief =
    0.069 * Math.sin(x * 7 + y * 2) * Math.sin(z * 8 - y * 4) +
    0.041 * Math.cos(y * 17 + x * 5 + z * 3) +
    0.028 * Math.sin(z * 19 + x * 14)
  const face = Math.max(
    y + 0.19 * x - 0.11 * z,
    0.83 * x + 0.49 * z - 0.12 * y,
    -0.89 * z + 0.28 * x + 0.21 * y,
  )
  return Math.min(
    1,
    0.954 + 0.046 * Math.tanh(18 * relief),
    (0.78 + 0.34 * relief) / Math.max(0.1, face),
  )
}

function outcrop(x: number, z: number, rx: number, ry: number, rz: number) {
  return {
    x,
    y: floorAt(x, z) + ry * 0.14,
    z,
    rx,
    ry,
    rz,
    flipped: grain(Math.floor(x), Math.floor(z)) < 0,
  }
}

const passages = [
  [12, -5, 38, -5, 4.4],
  [36, -5, 39, -5, 15],
  [36, -9, 30, -23, 5.1],
  [29, -29, 33, -30, 11.6],
  [34, -29, 55, -23, 4.6],
  [37, 1, 33, 15, 5.1],
  [32, 17, 32, 21, 10.5],
  [33, 20, 54, 16, 4.5],
  [39, -5, 55, -23, 5.6],
  [56, -24, 69, -25, 12],
  [39, -4, 53, 16, 5.4],
  [53, 16, 63, 18, 12],
  [65, 17, 82, -5, 5.8],
  [68, -24, 81, -5, 6.4],
  [54, -4, 59, -4, 8.8],
  [58, -4, 80, -5, 5.6],
  [80, -5, 84, -5, 13.5],
  [83, -6, 103, -9, 4.7],
  [104, -9, 106, -9, 11],
  [68, 14, 83, 16, 4.6],
  [81, 15, 89, 15, 10],
  [89, 15, 104, -8, 5.6],
  [79, -36, 73, -43, 5.3],
  [73, -43, 68, -53, 4.7],
  [58, 19, 55, 29, 5.5],
  [55, 29, 45, 42, 5.1],
  [105, -9, 115, -6, 5.3],
  [115, -6, 126, 1, 4.6],
  [62, -26, 80, -36, 4.7],
  [80, -36, 94, -34, 8.5],
  [94, -34, 105, -10, 4.6],
]
export const skylights = [
  [25, -6, 1.7],
  [49, -10, 2.2],
  [58, -27, 2.8],
  [76, -8, 3.9],
  [87, 16, 2.4],
  [86, -35, 2.1],
  [36, -8, 3.9],
  [56, 17, 3.8],
  [64, 14, 1.6],
  [104, -10, 3.2],
  [31, -31, 1.9],
]
const { x: west, z: north, width, depth, step } = headland
export const columns = width / step + 1,
  rows = depth / step + 1
export const ceiling = new Float32Array(columns * rows)
export const crown = new Float32Array(columns * rows)
export const cover = new Float32Array(columns * rows)

for (let j = 0; j < rows; j++) {
  for (let i = 0; i < columns; i++) {
    const x = west + i * step,
      z = north + j * step
    let span = -Infinity
    for (const [a, b, c, d, r] of passages) {
      const u = c - a,
        v = d - b
      const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)))
      span = Math.max(span, r - Math.hypot(x - a - u * t, z - b - v * t))
    }
    if (z < -18 && x < 43) span = Math.min(span, x - 23, z + 39)
    const rough =
      0.52 * Math.sin(0.81 * x + 0.4 * z) +
      0.49 * Math.cos(0.64 * z - 0.35 * x) +
      0.21 * Math.sin(2.1 * x + 1.32 * z) +
      0.12 * Math.cos(4 * z - x)
    const edge = Math.min(x - west, west + width - x, z - north, north + depth - z)
    const floor = floorAt(x, z)
    const bedding =
      Math.sin(0.21 * x + 0.12 * z) + 0.6 * Math.sin(0.31 * z - 0.17 * x) + 0.55 * rough
    const top =
      -2.35 + 0.87 * relief(0.082 * x, 0.11 * z) + 0.53 * relief(0.23 * x, 0.21 * z) + 0.18 * rough
    const flare = 1 - smooth(edge / 11)
    const wall = smooth((span + 1.6 + rough + 3.8 * flare) / (4.3 + 1.8 * flare))
    const sill = smooth((x - 58) / 6) * smooth((73 - x) / 6) * smooth((8 - Math.abs(z + 5)) / 3)
    const partition =
      smooth((x - 43) / 4) * smooth((54 - x) / 4) * smooth((7 - Math.abs(z + 5)) / 3)
    const arch = -4.35 + rough * 0.82 + flare * 1.4 - 28 * sill - 24 * partition
    const roof = floor - 2 + wall * (arch - floor + 2)
    const rim = smooth((edge - 2.9 + 1.15 * bedding) / 6) * smooth((span + 11 + 2.4 * bedding) / 9)
    const k = j * columns + i
    ceiling[k] = roof
    crown[k] = roof + rim * Math.max(0.4, top - roof)
    cover[k] = rim
    for (const [cx, cz, r] of skylights) {
      const aperture = Math.hypot(x - cx, z - cz) - r + 0.34 * rough
      if (aperture > 1.2) continue
      ceiling[k] += (1 - smooth(aperture / 1.2)) * (crown[k] - ceiling[k])
      if (aperture <= 0) ceiling[k] = crown[k]
    }
  }
}

export const folds: number[][] = []
const calcite = randomSequence(1597)
for (const [x, z, spread, length] of [
  [86, -35, 9, 7],
  [57, 16, 10, 3.4],
  [84, 15, 9, 4],
  [37, -6, 13, 5.8],
  [102, -10, 10, 3.7],
  [82, -5, 12, 10],
  [57, -4, 8, 8],
  [63, -24, 11, 9],
]) {
  for (let cluster = 0; cluster < 38; cluster++) {
    const angle = calcite() * 6.28,
      d = spread * (0.46 + 0.54 * calcite())
    const u = Math.round((x - west + Math.cos(angle) * d) / step)
    const v = Math.round((z - north + Math.sin(angle) * d) / step)
    const drop = length * (0.18 + 0.82 * calcite() ** 2)
    const peak = ceiling[u + v * columns]
    if (peak < -6 || peak > -3 || crown[u + v * columns] - peak < 1.1) continue
    folds.push([west + u * step, peak, north + v * step, drop])
    for (let j = -3; j <= 3; j++)
      for (let i = -3; i <= 3; i++) {
        const k = u + i + (v + j) * columns
        if (crown[k] - ceiling[k] < 1.1) continue
        const taper = Math.exp(-0.96 * Math.abs(i) - 0.59 * Math.abs(j))
        ceiling[k] = Math.min(ceiling[k], peak - drop * taper)
      }
  }
}

export function heightAt(values: Float32Array, x: number, z: number) {
  const u = (x - west) / step,
    v = (z - north) / step
  if (u < 0 || v < 0 || u >= columns - 1 || v >= rows - 1) return -Infinity
  const i = Math.floor(u),
    j = Math.floor(v),
    k = i + columns * j
  const a = u - i,
    b = v - j
  return a + b <= 1
    ? values[k] * (1 - a - b) + values[k + 1] * a + values[k + columns] * b
    : values[k + columns + 1] * (a + b - 1) +
        values[k + columns] * (1 - a) +
        values[k + 1] * (1 - b)
}

export function shelter(x: number, y: number, z: number) {
  if (x < west || x >= west + width || z < north || z >= north + depth || y > -1) return 0
  return (
    heightAt(cover, x, z) *
    smooth((-1 - y) / 4) *
    smooth(heightAt(crown, x, z) - heightAt(ceiling, x, z))
  )
}

function makeReef() {
  const reef = [
    outcrop(-4.6, -3.3, 2.3, 1.45, 2.6),
    outcrop(4.5, -5.7, 2.15, 1.35, 2.7),
    outcrop(-7.6, -7.8, 3.5, 4.3, 3.2),
    outcrop(-9, -13, 3.25, 4.65, 4.6),
    outcrop(-2.15, -2.55, 0.93, 0.87, 0.92),
    outcrop(2.7, -3.35, 0.96, 1.33, 1.2),
    outcrop(14, -11, 3.8, 5.8, 3.6),
    outcrop(15, 1, 4.3, 5.4, 3.4),
  ]
  for (const [x, z, dx, dz] of [
    [69, -50, -0.45, -0.89],
    [47, 40, -0.61, 0.79],
    [124, 0, 0.87, 0.49],
  ]) {
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 4; i++) {
        const t = i * 3.6 + side * 1.3,
          offset = side * (8.2 + 0.3 * t + 1.1 * Math.sin(t))
        const a = x + dx * t + dz * offset,
          b = z + dz * t - dx * offset
        const h = (-floorAt(a, b) - 2.5) * (0.59 - 0.32 * Math.tanh(t * 0.16))
        reef.push(outcrop(a, b, 3.8 + 0.81 * Math.cos(t), h / 1.14, 4.2 + Math.sin(t)))
        reef.push(outcrop(a - dz * side * 3, b + dx * side * 3, 1.9, h * 0.36, 2.5))
      }
    }
  }
  const scree = randomSequence(4607)
  for (const [x, z, h, r] of [
    [34, 1, 12, 2.4],
    [44, -12, 13, 1.9],
    [60, -29, 21, 2.6],
    [67, -20, 20, 2.4],
    [59, 22, 15, 1.7],
    [54, 10, 11, 1.8],
    [85, -12, 24, 2.5],
    [88, 1, 17, 2.3],
    [100, -14, 12, 1.7],
    [108, -5, 15, 2],
  ]) {
    reef.push(outcrop(x, z, r, Math.min(h, (-floorAt(x, z) - 1.45) / 1.14), r * 1.2))
  }
  for (let i = 0; i < 180; i++) {
    const x = 24 + scree() * 92,
      z = -38 + scree() * 68
    const gap = heightAt(ceiling, x, z) - floorAt(x, z)
    if (gap < 1 || gap > 9 || nearWreck(x, z)) continue
    const r = 0.45 + scree() * 1.8
    reef.push(outcrop(x, z, r, r * (0.5 + scree()), r * 1.3))
  }
  const talus = randomSequence(435)
  for (let i = 0; i < 74; i++) {
    const x = 51 + talus() * 23,
      z = -5 + (i % 2 ? -1 : 1) * (1.73 + 3.59 * talus())
    const size = 0.17 + 0.94 * talus() ** 2
    const height = size * (0.4 + talus())
    if (!nearWreck(x, z)) reef.push(outcrop(x, z, size, height, size * 0.8))
  }
  for (const [x, z, r, h] of [
    [-181.9, 84, 2.55, 5.3],
    [-174, 84.4, 2.22, 2.61],
    [-183, 80, 2.2, 4.12],
    [-170, 75, 2.19, 3.75],
    [-166, 71, 1.91, 2.5],
    [-1, 171, 1.7, 5.4],
    [-10, 156, 2.6, 6.1],
    [-84, -125, 1.6, 2.2],
    [-88, -135, 2.1, 2.33],
    [-10, -190, 1.7, 2.2],
    [-7, -201, 2.15, 3.8],
  ]) {
    reef.push(outcrop(x, z, r, h, 1.13 * r))
  }
  const random = randomSequence(2927183775)
  for (let i = 0; i < 276; i++) {
    const x = random() * 506 - 314,
      z = random() * 556 - 278
    const dx = floorAt(x + 2, z) - floorAt(x - 2, z),
      dz = floorAt(x, z + 2) - floorAt(x, z - 2)
    const slope = Math.hypot(dx, dz)
    if (slope < 0.75 && random() < 0.54) continue
    const angle = Math.atan2(dz, dx) + (random() - 0.5) * 0.56
    const u = Math.cos(angle),
      v = Math.sin(angle)
    const size = 1.6 + random() ** 2 * 4.6
    const height = size * (0.26 + 0.49 * random() + 0.21 * Math.min(2, slope))
    const n = 3 + Math.floor(random() * 5)
    for (let j = 0; j < n; j++) {
      const along = (j - n * 0.5) * size * 0.79,
        down = (random() - 0.5) * size * 0.6
      const a = x + along * v - down * u,
        b = z - along * u - down * v
      const r = size * (0.72 + random() * 0.53)
      if ((a > 6 && a < 137 && b > -61 && b < 52) || (Math.abs(a) < 11 && b > -52 && b < 18))
        continue
      if (wrecks.some((s) => inFootprint(s, a, b, r + 4)) || nearDestination(a, b, r + 3)) continue
      if (
        reefSites.some((site) => (a - site.x) ** 2 + (b - site.z) ** 2 < (site.radius + r + 3) ** 2)
      )
        continue
      const h = Math.min((-floorAt(a, b) - 3.5) / 1.14, height * (0.47 + random() * 0.61))
      if (h < 0.45) continue
      reef.push(outcrop(a, b, r * (0.49 + 0.51 * Math.abs(v)), h, r * (0.49 + 0.51 * Math.abs(u))))
      const d = r * (0.56 + 0.66 * random()),
        f = r * (random() - 0.5)
      const scale = r * (0.09 + 0.29 * random())
      reef.push(
        outcrop(
          a - u * d + v * f,
          b - v * d - u * f,
          scale,
          scale * (0.3 + 0.43 * random()),
          scale * (0.55 + 0.69 * random()),
        ),
      )
    }
  }
  for (const [cx, cz, r] of skylights) {
    const n = Math.ceil((6.28 * r) / 0.66)
    for (let i = 0; i < n; i++) {
      const a = ((i + random() * 0.42) * 2 * Math.PI) / n,
        d = r + 0.14 + random() * 0.41
      const x = cx + d * Math.sin(a),
        z = cz + d * Math.cos(a)
      const y = heightAt(crown, x, z) - 0.22
      const size = 0.47 + 0.39 * random()
      reef.push({
        x,
        y,
        z,
        rx: size,
        ry: size * (0.51 + 0.57 * random()),
        rz: size * 0.92,
        flipped: random() < 0.5,
      })
    }
  }
  const lip = randomSequence(839)
  for (const center of [37, 76]) {
    for (let i = 0; i < 63; i++) {
      const a = i * 2.4,
        d = 3.4 + lip() * 1.7
      const x = center + d * Math.cos(a),
        z = -6 + d * Math.sin(a)
      const size = 0.24 + lip() ** 2 * 1.07
      reef.push(outcrop(x, z, size, 0.7 * size, size * (0.62 + lip() * 0.55)))
    }
  }
  return reef
}
export const ledges = [
  ...reefSites,
  ...[
    [-196, 110],
    [-41, 14],
    [-30, 47],
    [-127, 16],
    [-119, -76],
    [-82, -15],
    [17, 58],
    [-54, 89],
    [31, -93],
    [-150, 48],
    [-129, -36],
    [-141, -55],
    [4, 30],
    [-34, 132],
    [54, -77],
    [-135, -185],
    [-115, 174],
    [82, 61],
    [-131, 69],
  ].map(([x, z]) => ({ id: 'shelf', x, y: floorAt(x, z) + 4, z })),
].map((site) => {
  const random = randomSequence(7541 + site.x * 531 + site.z)
  const coral = site.id === 'molasses',
    lava = site.id === 'espelho'
  const spurs = []
  const n = coral ? 6 : lava ? 7 : 4
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const along = (t - 0.5) * (coral ? 15 : lava ? 19 : 10)
      const across = side * (4.5 + random() * 1.3) + 1.3 * Math.sin(5 * t + site.z)
      const x = site.x + (coral ? across : along),
        z = site.z + (coral ? along : across)
      const depth = -floorAt(x, z)
      const size = 1.5 + random() * 1.4
      const height = Math.min(
        depth - 3.1,
        (coral ? 8.4 : lava ? 7 : 3.3) *
          (0.41 + 0.59 * Math.sin(Math.PI * t)) *
          (0.7 + 0.34 * random()),
      )
      spurs.push(outcrop(x, z, size, height / 1.14, size * (0.8 + 0.57 * random())))
      for (let j = 0; j < 3; j++) {
        const a = random() * 6.28,
          r = 0.56 + random() * 1.45
        const u = x + Math.cos(a) * size,
          v = z + Math.sin(a) * size
        const h = Math.min((-floorAt(u, v) - 2.4) / 1.14, height * (0.23 + random() * 0.49))
        spurs.push(outcrop(u, v, r, h, r * 1.2))
      }
    }
  }
  return { ...site, spurs }
})

export const rocks = [...makeReef(), ...ledges.flatMap((ledge) => ledge.spurs)]
