import { Vector3 } from 'three'
import type { Discovery } from './atlas.ts'
import { nearbyRocks, type WreckContacts } from './contacts.ts'
import { chartPins, type Location } from './discoveries.ts'
import type { Species, createWildlife } from './wildlife.ts'
import { nearDestination } from './destinationSites.ts'
import {
  ceiling,
  crown,
  floorAt,
  heightAt,
  inFootprint,
  headland,
  randomSequence,
  reefSites,
  rocks,
  surveyLines,
  wrecks,
} from './terrain.ts'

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
    if (nearDestination(x, z, 7) || wrecks.some((s) => inFootprint(s, x, z, 10))) continue
    if (floorAt(x, z) > -7 || floorAt(x, z - 3) > -6.6) continue
    if (
      rocks.some(
        (s) =>
          s.y + s.ry > -6.6 &&
          Math.abs(s.x - x) < s.rx + 2.5 &&
          s.z > z - s.rz - 4 &&
          s.z < z + s.rz + 2.5,
      )
    )
      continue
    return { x, z }
  }
}

// Use the shaft that actually connects to the gallery. The closest hole
// in plan view can be on the far side of a submerged wall.
const approaches: Partial<Record<Discovery, [number, number]>> = {
  cathedral: [36, -8],
  sparks: [36, -8],
  fossil: [76, -8],
  angelita: [76, -8],
  gypsum: [31, -31],
  ochre: [56, 17],
  cenote: [56, 17],
  bloom: [104, -10],
  // Keep the surface camera clear of the clock tower and support buoy.
  curon: [-6, 172],
  aquarius: [81, -87],
}

function openColumn(x: number, z: number, contacts: WreckContacts) {
  if (floorAt(x, z) > -6.55) return false
  const top = new Vector3(),
    bottom = new Vector3(),
    probe = new Vector3()
  // Include clearance for the frame, the cable bow and the camera swing.
  for (let i = 0; i <= 8; i++) {
    const angle = (i * Math.PI) / 4
    const u = x + (i ? Math.cos(angle) * 0.84 : 0),
      v = z + (i ? Math.sin(angle) * 0.84 : 0)
    const roof = heightAt(crown, u, v)
    if (roof > -6.35 && roof > heightAt(ceiling, u, v)) return false
    top.set(u, 12, v)
    bottom.set(u, -6.35, v)
    if (floorAt(u, v) > bottom.y || contacts.crosses(top, bottom)) return false
    for (const rock of nearbyRocks(bottom)) {
      if (
        rock.y + rock.ry > bottom.y &&
        ((u - rock.x) / rock.rx) ** 2 + ((v - rock.z) / rock.rz) ** 2 < 1
      )
        return false
    }
  }
  // A thin post can fall between two rays.
  for (let i = 0; i <= 38; i++) {
    bottom.set(x, 1.4 - 0.2 * i, z)
    contacts.collide(probe.copy(bottom), 0.3)
    if (!probe.equals(bottom)) return false
  }
  return true
}

export function revisitDrop(
  id: Discovery,
  found: Set<Discovery>,
  sightings: Map<Species, Location>,
  animals: ReturnType<typeof createWildlife>['animals'],
  contacts: WreckContacts,
) {
  if (!found.has(id)) return
  const pin = chartPins(found, sightings).get(id)
  const approach = approaches[id]
  let target = approach ? { x: approach[0], z: approach[1] } : pin
  if (!target) {
    // Logs from before wildlife pins still have the species ID. Return to
    // a point on its patrol without adding a fabricated sighting to the map.
    const route = animals.find((a) => a.id === id)
    if (!route) return
    target = {
      x: route.x + route.rx * Math.sin(route.phase),
      z: route.z + route.rz * Math.cos(route.phase),
    }
  }
  // Start directly overhead when possible. For a shallow or obstructed
  // pin, try nearby water with the forward camera facing the site first.
  for (let radius = 0; radius <= 32; radius++) {
    const count = Math.max(1, Math.ceil(radius * 2 * Math.PI))
    for (let i = 0; i < count; i++) {
      const a = ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * 2 * Math.PI) / count
      const x = target.x + radius * Math.sin(a),
        z = target.z + radius * Math.cos(a)
      if (openColumn(x, z, contacts)) return { x, z }
    }
  }
}
