import { nearDestination } from './destinationSites.ts'
import { inFootprint, floorAt, headland, randomSequence, reefSites, rocks, surveyLines, wrecks } from './terrain.ts'

// Draw uniformly by area across the shelf and basins. Reject solid ground
// anywhere along the plunge, the camera orbit or the first few metres ahead.
export function randomDrop(random = randomSequence(Math.floor(Math.random() * 2 ** 32))) {
  for (;;) {
    const a = random() * Math.PI * 2
    const r = Math.sqrt(random())
    const x = -54 + 290 * r * Math.cos(a),
      z = 310 * r * Math.sin(a)
    if (x > headland.x - 5 && z > headland.z - 5 && z < headland.z + headland.depth + 6) continue
    if (reefSites.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius + 10)) continue
    if (surveyLines.some(({ top }) => Math.hypot(top[0] - x, top[2] - z) < 6)) continue
    if (nearDestination(x,z,7) || wrecks.some((s) => inFootprint(s,x,z,10))) continue
    if (floorAt(x, z) > -7 || floorAt(x, z - 3) > -6.6) continue
    if (
      rocks.some(
        (s) =>
          s.y + s.ry > -6.6 && Math.abs(s.x - x) < s.rx + 2.5 && s.z > z - s.rz - 4 && s.z < z + s.rz + 2.5,
      )
    )
      continue
    return { x, z }
  }
}
