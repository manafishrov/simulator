// Metres in the local dive site frame. Terrain is shared by the renderer and dynamics.
export function floorAt(x: number, z: number): number {
  const bank = x + 1.9 * Math.sin(z * 0.21)
  // A shelf drops into the basin just beyond the narrow entrance.
  const basin = Math.max(0, Math.min(1, (1 - ((x + 1) / 17) ** 2 - ((z + 29) / 17) ** 2) * 1.8))
  return -8.55 - 5.7 * basin * basin * (3 - 2 * basin) + 0.33 * Math.sin(z * 0.41 + x * 0.14)
    + 0.22 * Math.sin(x * 0.77 + z * 0.16) + 0.08 * Math.cos(x * 1.31 - z * 0.52)
    + 1.1 * (1 - Math.exp(-bank * bank * 0.024)) + 0.55 * Math.sin(z * 0.11 - x * 0.21)
}

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Radial weathering of the unit sphere before scaling to the rock ellipsoid.
export function rockRadius(x: number, y: number, z: number) {
  const relief = .069 * Math.sin(x * 7 + y * 2) * Math.sin(z * 8 - y * 4)
    + .041 * Math.cos(y * 17 + x * 5 + z * 3) + .028 * Math.sin(z * 19 + x * 14)
  // Erode into the contact surface. Even the highest ridges must stay
  // inside it so the lens can approach the reef without looking through it.
  return .955 + .045 * Math.tanh(18 * relief)
}

function outcrop(x: number, z: number, rx: number, ry: number, rz: number) {
  return { x, y: floorAt(x, z) + ry * 0.14, z, rx, ry, rz }
}

// A navigable cut through the skerries, opening out to scattered reefs.
function makeReef() {
  const reef = [
    outcrop(-4.6, -3.3, 2.3, 1.45, 2.6),
    outcrop(4.5, -5.7, 2.15, 1.35, 2.7),
    outcrop(-7.6, -7.8, 3.5, 4.3, 3.2),
    outcrop(-7.6, -12.9, 3.25, 4.65, 4.6),
    outcrop(5.6, -10.6, 3.9, 4.9, 4.3),
    outcrop(5.3, -15.7, 3.4, 5.3, 3.9),
    outcrop(-8.8, -17.3, 4.2, 6.9, 4.1),
    outcrop(-2.15, -2.55, .93, .87, .92),
    outcrop(2.7, -3.35, .96, 1.33, 1.2),
  ]
  // Overlapping rock bridges form a continuous ceiling. These participate
  // in the same contact and orbit-camera tests as the surrounding reef.
  reef.push(
    { x: -1.1, y: -2.37, z: -9.6, rx: 7.2, ry: 2.05, rz: 3.1 },
    { x: -2.0, y: -2.15, z: -14, rx: 8.7, ry: 2.13, rz: 4.8 },
    { x: -1, y: -2.02, z: -28, rx: 15.5, ry: 1.92, rz: 15.8 },
    outcrop(-7.6, -24, 1.6, 5.1, 1.8), outcrop(5.8, -29, 1.9, 6.4, 1.6),
    outcrop(-3.6, -34, 2.8, 3.7, 2.2), outcrop(5.7, -20, 2.7, 3.2, 3.1),
  )
  const random = randomSequence(4607)
  for (let i = 0; i < 23; i++) {
    const a = i * 2 * Math.PI / 26 + .49
    reef.push(outcrop(-1 + 14.8 * Math.sin(a), -29 + 14.7 * Math.cos(a),
      3.1 + 1.6 * random(), 5.6 + 1.2 * random(), 3.6 + 1.7 * random()))
  }
  for (let i = 0; i < 105; i++) {
    const angle = random() * Math.PI * 2
    const radius = Math.sqrt(100 + 1720 * random())
    const x = radius * Math.cos(angle)
    const z = radius * Math.sin(angle)
    if (Math.abs(x) < 18 && z < 0) continue
    const size = 1 + 2.85 * random()
    reef.push(outcrop(x, z, size, size * (0.5 + random()), size * (0.65 + random() * 0.5)))
  }
  return reef
}

// Centre, radius and stone thickness of the drowned observatory's meridian.
export const meridian = { x: -1.65, y: -8.92, z: -24, radius: 4.43, tube: .23 }

export const relics = [
  { x: -3.4, z: -13, name: 'The bathysquawk' },
  { x: 3, z: -21, name: 'Player two' },
  { x: -7, z: -31, name: 'The last keeper' },
].map(site => ({ ...site, y: floorAt(site.x, site.z) + 1.04 }))

const plinths = relics.map(({ x, z }) => outcrop(x, z, .89, .93, .78))
export const rocks = [...makeReef(), ...plinths]
export function isPlinth(rock: typeof rocks[number]) { return plinths.includes(rock) }
export function nearRelic(x: number, z: number) {
  return relics.some(site => (site.x - x)**2 + (site.z - z)**2 < 2.4)
}
