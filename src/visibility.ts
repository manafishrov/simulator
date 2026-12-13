import { insideBed } from './lowerCave.ts'
import { Raycaster, Vector3, type Mesh } from 'three'
import { ceiling, crown, heightAt } from './terrain.ts'
import { nearbyRocks } from './contacts.ts'

const p = new Vector3()
export function blocked(eye: Vector3, center: Vector3) {
  const steps = Math.ceil(eye.distanceTo(center) * 2)
  for (let i = 1; i < steps; i++) {
    p.lerpVectors(eye, center, i / steps)
    const { x, y, z } = p
    if (insideBed(x, y, z) || (y > heightAt(ceiling, x, z) && y < heightAt(crown, x, z)))
      return true
    for (const r of nearbyRocks(p)) {
      if (((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 + ((z - r.z) / r.rz) ** 2 < 1)
        return true
    }
  }
  return false
}

const sight = new Raycaster()
export function obscured(eye: Vector3, target: Vector3, scenery: Mesh[], subject?: Mesh) {
  if (blocked(eye, target)) return true
  sight.set(eye, p.subVectors(target, eye).normalize())
  sight.far = eye.distanceTo(target)
  return scenery.some(
    (model) =>
      model !== subject &&
      (model.geometry.boundingBox ?? model.geometry.boundingSphere!).distanceToPoint(eye) <
        sight.far &&
      sight.intersectObject(model, true).length,
  )
}
