// Metres in the local dive site frame. Terrain is shared by the renderer and dynamics.
export function floorAt(x: number, z: number): number {
  const bank = x + 1.9 * Math.sin(z * 0.21)
  return -8.55 + 0.33 * Math.sin(z * 0.41 + x * 0.14)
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
    outcrop(-6.3, -7.8, 3.9, 3.85, 3.2),
    outcrop(-4.4, -12.9, 2.35, 2.35, 3.6),
    outcrop(8.7, -11.6, 4.6, 4.5, 4.3),
    outcrop(3.1, -15.7, 2.15, 2.9, 2.5),
    outcrop(-1.8, -22, 3.8, 3.65, 3.1),
    outcrop(-2.15, -2.55, .93, .87, .92),
    outcrop(2.7, -3.35, .96, 1.33, 1.2),
  ]
  const random = randomSequence(4607)
  for (let i = 0; i < 105; i++) {
    const angle = random() * Math.PI * 2
    const radius = Math.sqrt(100 + 1720 * random())
    const x = radius * Math.cos(angle)
    const z = radius * Math.sin(angle)
    if (Math.abs(x) < 10 && z < 0 && z > -23) continue
    const size = 1 + 2.85 * random()
    reef.push(outcrop(x, z, size, size * (0.5 + random()), size * (0.65 + random() * 0.5)))
  }
  return reef
}

export const rocks = makeReef()
