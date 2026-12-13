import { Vector3 } from 'three'
import { ceiling, crown, floorAt, heightAt } from './terrain.ts'
import { nearbyRocks } from './contacts.ts'

const p = new Vector3()
export function blocked(eye: Vector3, center: Vector3) {
  const steps = Math.ceil(eye.distanceTo(center) * 2)
  for (let i = 1; i < steps; i++) {
    p.lerpVectors(eye, center, i / steps)
    const { x, y, z } = p
    if (y < floorAt(x, z) || (y > heightAt(ceiling, x, z) && y < heightAt(crown, x, z))) return true
    for (const r of nearbyRocks(p)) {
      if (((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 + ((z - r.z) / r.rz) ** 2 < 1) return true
    }
  }
  return false
}
