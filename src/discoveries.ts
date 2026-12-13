import * as T from 'three'
import { references, type Discovery } from './atlas.ts'
import { floorAt, wrecks } from './terrain.ts'

const key = 'manafish.discoveries.v1'
const landmarks = [
  { id:'limestone', x:86, z:-35, y:-10, radius:6 },
  { id:'cenote', x:58, z:17, y:-9, radius:6 },
  { id:'bloom', x:104, z:-9, y:-9, radius:6 },
  { id:'canyon', x:-220, z:20, y:floorAt(-220,20)+3, radius:10 },
  { id:'summit', x:-36, z:197, y:floorAt(-36,197)+3, radius:10 },
] as const
export const targets = [...wrecks, ...landmarks]
export const total = targets.length

// Only discovery keys survive a reload. A disabled or full storage area
// still allows the pilot to complete the survey for this session.
export function loadFinds(storage?: Pick<Storage,'getItem'>) {
  const found = new Set<Discovery>()
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(key) ?? '[]')
    if (Array.isArray(saved)) for (const {id} of targets) if (saved.includes(id)) found.add(id)
  } catch { /* Unavailable or malformed local data. */ }
  return found
}

export function createLog(models: T.Mesh[], discover: (id: Discovery, count: number) => void,
  found = new Set<Discovery>(), storage?: Pick<Storage,'setItem'>) {
  const ray = new T.Raycaster()
  const center = new T.Vector2()
  ray.far = 7
  function unlock(id: Discovery) {
    found.add(id)
    try { (storage ?? localStorage).setItem(key, JSON.stringify([...found])) } catch { /* Session only. */ }
    discover(id,found.size)
  }
  return (camera: T.Camera) => {
    const p = camera.position
    for (const [i,site] of wrecks.entries()) {
      if (found.has(site.id)) continue
      const dx = site.x-p.x, dz = site.z-p.z
      if (dx*dx+dz*dz > (site.range+ray.far)**2) continue
      camera.updateMatrixWorld()
      ray.setFromCamera(center,camera)
      if (ray.intersectObject(models[i],false).length) unlock(site.id)
    }
    for (const {id,x,y,z,radius} of landmarks) {
      if (!found.has(id) && p.y < -4 && (x-p.x)**2+(z-p.z)**2+(y-p.y)**2 < radius**2) unlock(id)
    }
  }
}

export function placeLink(id: Discovery) {
  const [,place,,url] = references[id]
  return `<a target="_blank" rel="noopener noreferrer" href="${url}">${place} ↗</a>`
}
