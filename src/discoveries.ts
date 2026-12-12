import * as T from 'three'
import { wrecks } from './terrain.ts'

// Log a wreck only when the pilot has a close sighting through the camera.
export function createLog(models: T.Mesh[], discover: (name: string, count: number) => void) {
  const found = new Set<number>()
  const ray = new T.Raycaster()
  const center = new T.Vector2()
  ray.far = 7
  return (camera: T.Camera) => {
    for (const [i,site] of wrecks.entries()) {
      if (found.has(i)) continue
      const dx = site.x-camera.position.x, dz = site.z-camera.position.z
      if (dx*dx+dz*dz > (site.range+ray.far)**2) continue
      camera.updateMatrixWorld()
      ray.setFromCamera(center,camera)
      if (ray.intersectObject(models[i],false).length) {
        found.add(i)
        discover(site.name,found.size)
      }
    }
  }
}
