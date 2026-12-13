import * as T from 'three'
import { references, type Discovery } from './atlas.ts'
import { blocked } from './visibility.ts'
import { speciesIds, type Species } from './wildlife.ts'
import { wrecks } from './terrain.ts'

const key = 'manafish.discoveries.v1'
export const landmarks = [
  { id: 'limestone', x: 86, z: -35, y: -10, radius: 6 },
  { id: 'cenote', x: 58, z: 17, y: -9, radius: 6 },
  { id: 'bloom', x: 104, z: -9, y: -9, radius: 6 },
] as const
export const targets = [...wrecks, ...landmarks, ...speciesIds.map((id) => ({ id }))]
export const total = targets.length

// Only discovery keys survive a reload. A disabled or full storage area
// still allows the pilot to complete the survey for this session.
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

export function createLog(
  models: T.Mesh[],
  discover: (id: Discovery, count: number) => void,
  found = new Set<Discovery>(),
  storage?: Pick<Storage, 'setItem'>,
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
    if (p.y >= 0) return
    camera.updateMatrixWorld()
    ray.far = 9.5
    for (const [i, site] of wrecks.entries()) {
      if (found.has(site.id)) continue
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
    for (const { id, mesh } of animals) {
      if (found.has(id) || !mesh.visible) continue
      const distance = mesh.position.distanceTo(p)
      if (distance > (id === 'turtle' ? 4 : 8)) continue
      point.copy(mesh.position).project(camera)
      if (Math.abs(point.x) > 0.83 || Math.abs(point.y) > 0.83 || Math.abs(point.z) > 1) continue
      if (!obscured(p, mesh.position, scenery)) unlock(id)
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
