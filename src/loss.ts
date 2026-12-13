import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { Simulation } from './physics.ts'
import { nearbyRocks } from './contacts.ts'
import { ceiling, crown, floorAt, heightAt } from './terrain.ts'
import { surfaceAt } from './waves.ts'

export type LossCause = 'battery' | 'pressure'
const smooth = MathUtils.smoothstep

// A simulator exercise, independent of the pilot's density calibration.
// All discovery sites sit above this depth. A brief overshoot is recoverable.
export class PressureLimit {
  private warned = false
  private exposure = 0

  update(depth: number, dt: number) {
    if (depth < 95) this.warned = false
    if (depth <= 100) {
      const cleared = this.exposure > 0
      this.exposure = 0
      if (cleared) return 'clear'
      if (depth >= 97 && !this.warned) {
        this.warned = true
        return 'approach'
      }
      return
    }
    const first = this.exposure === 0
    this.exposure += dt
    if (this.exposure >= 4 - 1e-8) return 'breach'
    if (first) return 'ascend'
  }
}

// Cut on the blackout between the last camera frame and the outside shot.
// Fade all the way to black again before revealing the launch menu.
export function lossFrame(cause: LossCause, elapsed: number) {
  const flood = cause === 'pressure'
  const cut = flood ? 1.25 : 0.6
  const t = elapsed - cut
  return {
    onboard: t < 0,
    flood: flood && t < 0 ? elapsed : 0,
    light: (1 - smooth(t, -0.24, 0.95)) * (0.72 + 0.28 * Math.cos(19 * elapsed) ** 2),
    fade: t < 0 ? smooth(t, -0.4, 0) : 1 - smooth(t, 0, 0.48) + smooth(t, 4.55, 6.15),
    pullback: smooth(t, 0, 5.8),
    done: t >= 6.15,
  }
}

// Limit the dolly to the free space around the vehicle, including when
// the last frame is taken between decks or under a cave ceiling.
export function createLossCamera() {
  const camera = new PerspectiveCamera(45, 1, 0.012, 95)
  const point = new Vector3(),
    direction = new Vector3(),
    offset = new Vector3()
  let angle = 0,
    elevation = 0
  function clearance(sim: Simulation, azimuth: number, pitch: number, radius: number) {
    direction.set(Math.sin(azimuth), pitch, -Math.cos(azimuth)).normalize()
    const origin = sim.position
    for (let r = 0.1; r <= radius + 0.05; r += 0.05) {
      point.copy(origin).addScaledVector(direction, r)
      const { x, y, z } = point
      if (
        y < floorAt(x, z) + 0.045 ||
        y > surfaceAt(x, z, sim.worldTime) - 0.04 ||
        (y > heightAt(ceiling, x, z) - 0.035 && y < heightAt(crown, x, z) + 0.035) ||
        nearbyRocks(point).some(
          (a) =>
            ((x - a.x) / (a.rx + 0.04)) ** 2 +
              ((y - a.y) / (a.ry + 0.04)) ** 2 +
              ((z - a.z) / (a.rz + 0.04)) ** 2 <
            1,
        ) ||
        sim.wrecks.crosses(origin, point)
      )
        return Math.max(0.05, r - 0.065)
    }
    return radius
  }
  function choose(sim: Simulation) {
    const nose = point.set(0, 0, -1).applyQuaternion(sim.orientation)
    const forward = Math.atan2(nose.x, -nose.z)
    let best = -Infinity
    for (const pitch of [0.32, -0.22, 0.9, -1.1]) {
      for (const turn of [0.74, -0.74, 1.55, -1.55, 0, 2.4, -2.4, Math.PI]) {
        const a = forward + turn
        const score =
          Math.min(1.55, clearance(sim, a, pitch, 1.6)) -
          0.055 * Math.abs(turn - 0.74) -
          0.08 * Math.abs(pitch - 0.32)
        if (score > best) {
          angle = a
          elevation = pitch
          best = score
        }
        if (score >= 1.55) return
      }
    }
  }
  function update(sim: Simulation, aspect: number, progress: number) {
    const scale = Math.max(1, 0.95 / aspect)
    const distance = (0.68 + progress * 0.86) * scale
    const yaw = angle + progress * 0.45,
      pitch = elevation + 0.19 * progress
    let available = clearance(sim, yaw, pitch, distance)
    if (available < 0.48) {
      choose(sim)
      available = clearance(sim, angle, elevation, distance)
    }
    offset.copy(direction).multiplyScalar(Math.min(distance, available))
    camera.position.addVectors(sim.position, offset)
    // Let the vehicle drop through the frame as it sinks away from us.
    const lag = MathUtils.clamp(-sim.velocity.y * 0.72, 0, 0.27) * progress
    camera.lookAt(point.copy(sim.position).addScaledVector(camera.up, lag))
    camera.aspect = aspect
    camera.fov = MathUtils.clamp(
      2 * Math.atan((0.27 * scale) / available) * MathUtils.RAD2DEG,
      45,
      99,
    )
    camera.updateProjectionMatrix()
    return camera
  }
  return { choose, update }
}
