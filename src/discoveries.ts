import * as T from 'three'
import { references, type Discovery } from './atlas.ts'
import { blocked } from './visibility.ts'
import { speciesIds, type Species } from './wildlife.ts'
import { reefSites, wrecks } from './terrain.ts'

const key = 'manafish.discoveries.v1'
const chambers = [
  { id: 'cathedral', x: 37, z: -5, y: -12, radius: 9 },
  { id: 'gypsum', x: 31, z: -29, y: -17, radius: 7 },
  { id: 'ochre', x: 32, z: 21, y: -12, radius: 4.8 },
  { id: 'sparks', x: 47, z: -5, y: -35, radius: 6 },
  { id: 'limestone', x: 86, z: -35, y: -10, radius: 6 },
  { id: 'cenote', x: 58, z: 17, y: -9, radius: 6 },
  { id: 'angelita', x: 78, z: -5, y: -27, radius: 7 },
  { id: 'bloom', x: 104, z: -9, y: -9, radius: 6 },
] as const
export const landmarks = [...reefSites, ...chambers] as const
export const caveIds = new Set<Discovery>(['canoe', 'fossil', ...chambers.map(({ id }) => id)])

export function caveProgress(found: Set<Discovery>) {
  let count = 0
  for (const id of caveIds) if (found.has(id)) count++
  return count
}

export const targets = [...wrecks, ...landmarks, ...speciesIds.map((id) => ({ id }))]
export const total = targets.length

// A disabled or full storage area still allows discoveries during this session.
export function loadFinds(storage?: Pick<Storage, 'getItem'>) {
  const found = new Set<Discovery>()
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(key) ?? '[]')
    if (Array.isArray(saved)) for (const { id } of targets) if (saved.includes(id)) found.add(id)
  } catch {
    /* Unavailable or malformed local data. */
  }
  return found
}

export type Location = { x: number; y: number; z: number }
const sightingKey = 'manafish.sightings.v1'

// A wildlife pin is a snapshot of a real encounter, never a route centre.
// Older logs only have IDs. Fill in missing coordinates on the next sighting.
export function loadSightings(found: Set<Discovery>, storage?: Pick<Storage, 'getItem'>) {
  const sightings = new Map<Species, Location>()
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(sightingKey) ?? '{}')
    for (const id of speciesIds) {
      const p = saved?.[id]
      if (
        found.has(id) &&
        p &&
        [p.x, p.y, p.z].every(Number.isFinite) &&
        Math.abs(p.x) < 1000 &&
        Math.abs(p.z) < 1000 &&
        p.y <= 0 &&
        p.y >= -100
      )
        sightings.set(id, { x: p.x, y: p.y, z: p.z })
    }
  } catch {
    /* The log can still be used without map data. */
  }
  return sightings
}

export function chartPins(found: Set<Discovery>, sightings: Map<Species, Location>) {
  const pins = new Map<Discovery, Location>()
  for (const site of [...wrecks, ...landmarks]) if (found.has(site.id)) pins.set(site.id, site)
  for (const [id, point] of sightings) if (found.has(id)) pins.set(id, point)
  return pins
}

export function createLog(
  models: T.Mesh[],
  discover: (id: Discovery, count: number) => void,
  found = new Set<Discovery>(),
  storage?: Pick<Storage, 'setItem'>,
  sightings?: Map<Species, Location>,
) {
  const ray = new T.Raycaster()
  const sight = new T.Raycaster()
  function obscured(eye: T.Vector3, target: T.Vector3, scenery: T.Mesh[], subject?: T.Mesh) {
    if (blocked(eye, target)) return true
    sight.set(eye, point.subVectors(target, eye).normalize())
    sight.far = eye.distanceTo(target)
    return scenery.some(
      (model) =>
        model !== subject &&
        model.geometry.boundingSphere!.distanceToPoint(eye) < sight.far &&
        sight.intersectObject(model, false).length,
    )
  }
  const point = new T.Vector3()
  // Sample the middle of the actual camera crop. The side rays catch hulls
  // and decks that are framed well but do not cover the exact centre pixel.
  const samples = [
    [0, 0],
    [0, -0.44],
    [0.48, 0],
    [-0.48, 0],
    [0, 0.44],
    [0.46, -0.4],
    [-0.46, -0.4],
    [0.46, 0.4],
    [-0.46, 0.4],
  ].map(([x, y]) => new T.Vector2(x, y))
  function unlock(id: Discovery) {
    found.add(id)
    try {
      ;(storage ?? localStorage).setItem(key, JSON.stringify([...found]))
    } catch {
      /* Session only. */
    }
    discover(id, found.size)
  }
  return (camera: T.Camera, animals: { id: Species; mesh: T.Mesh }[] = [], scenery = models) => {
    const p = camera.position
    camera.updateMatrixWorld()
    ray.far = 9.5
    for (const [i, site] of wrecks.entries()) {
      if (found.has(site.id) || (p.y >= 0 && site.id !== 'curon')) continue
      const model = models[i]
      if (model.geometry.boundingSphere!.distanceToPoint(p) > ray.far) continue
      for (const sample of samples) {
        ray.setFromCamera(sample, camera)
        const hit = ray.intersectObject(model, false)[0]
        if (hit && !obscured(p, hit.point, scenery, model)) {
          unlock(site.id)
          break
        }
      }
    }
    if (p.y >= 0) return
    for (const { id, mesh } of animals) {
      if (!mesh.visible || (found.has(id) && (!sightings || sightings.has(id)))) continue
      const distance = mesh.position.distanceTo(p)
      const range = id === 'seadevil' ? 3.2 : id === 'sixgill' ? 5 : id === 'turtle' ? 4 : 8
      if (distance > range) continue
      point.copy(mesh.position).project(camera)
      if (Math.abs(point.x) > 0.83 || Math.abs(point.y) > 0.83 || Math.abs(point.z) > 1) continue
      if (obscured(p, mesh.position, scenery)) continue
      if (sightings) {
        const { x, y, z } = mesh.position
        sightings.set(id, { x, y, z })
        try {
          ;(storage ?? localStorage).setItem(sightingKey, JSON.stringify(Object.fromEntries(sightings)))
        } catch {
          /* Session only. */
        }
      }
      if (!found.has(id)) unlock(id)
    }
    for (const { id, x, y, z, radius } of landmarks) {
      if (!found.has(id) && p.y < -4 && (x - p.x) ** 2 + (z - p.z) ** 2 + (y - p.y) ** 2 < radius ** 2)
        unlock(id)
    }
  }
}

export function placeLink(id: Discovery) {
  const [, place, , url] = references[id]
  return `<a target="_blank" rel="noopener noreferrer" href="${url}">${place} ↗</a>`
}
