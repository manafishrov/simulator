import { MathUtils, Vector3, Vector4 } from 'three'
import type { Simulation } from './physics.ts'
import { floorAt } from './terrain.ts'

// A short thruster burst lifts a cloud from the nearest deck or seabed.
// The current carries it independently once the ROV has moved on.
export function createSilt() {
  const cloud = new Vector4(0, 0, 0, 0)
  const origin = new Vector3(),
    offset = new Vector3(),
    ray = new Vector3()
  let last = 0
  function reset() {
    last = cloud.w = 0
  }
  function update(sim: Simulation) {
    const { position: p, time, thrusters } = sim
    const dt = MathUtils.clamp(time - last, 0, 0.25)
    last = time
    // Factory full surge commands about 30% duty on four motors.
    let rpm = 0
    for (const value of thrusters) rpm = Math.max(rpm, Math.abs(value))
    if (cloud.w > 0) {
      origin.addScaledVector(sim.current, dt * 0.71)
      origin.y += dt * (cloud.w * 0.12 - 0.046)
      cloud.w = Math.max(0, cloud.w - dt * 0.135)
    }
    if (rpm > 0.16) {
      let gap = p.y - floorAt(p.x, p.z)
      if (gap > 0.82 && sim.wrecks.crosses(p, offset.copy(p).setY(p.y - 0.82))) gap = 0.47
      const wash =
        MathUtils.smoothstep(rpm, 0.16, 0.37) * (1 - MathUtils.smoothstep(gap, 0.16, 0.82))
      if (wash > 0) {
        offset.set(0, 0, 0.28).applyQuaternion(sim.orientation).add(p)
        offset.y = p.y - gap + 0.19
        if (cloud.w < 0.04) origin.copy(offset)
        if (origin.distanceToSquared(offset) < 4) {
          origin.lerp(offset, 1 - Math.exp(-dt * wash))
          cloud.w = Math.min(1, cloud.w + dt * wash * 1.46)
        }
      }
    }
    cloud.set(origin.x, origin.y, origin.z, cloud.w)
  }
  function masks(eye: Vector3, target: Vector3) {
    if (cloud.w < 0.54) return false
    offset.subVectors(origin, eye)
    ray.subVectors(target, eye)
    const t = MathUtils.clamp(offset.dot(ray) / Math.max(1e-6, ray.lengthSq()), 0, 1)
    return offset.addScaledVector(ray, -t).lengthSq() < cloud.w ** 2
  }
  return { cloud, update, masks, reset }
}
