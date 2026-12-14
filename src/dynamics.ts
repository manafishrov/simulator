import { Vector3 } from 'three'
import hull from './hull.json' with { type: 'json' }

export const mass = 3.5
export const gravity = 9.81
export const centre = new Vector3().fromArray(hull.com)
const displacedMass = hull.mass
const payloadRadius = 0.035
const payloadLength = 0.16
const transverse = payloadRadius ** 2 / 4 + payloadLength ** 2 / 12
const payloadInertiaPerKg = new Vector3(transverse, transverse, payloadRadius ** 2 / 2)
const inertia = new Vector3()
  .fromArray(hull.inertia)
  .multiply(new Vector3(1.25, 1.35, 1.55))
  .addScaledVector(payloadInertiaPerKg, mass - displacedMass)
const effectiveMass = new Vector3(0.43, 0.72, 0.27).multiplyScalar(displacedMass).addScalar(mass)
const motors = hull.thrusters.map(({ position, axis }) => {
  const force = new Vector3().fromArray(axis).multiplyScalar(0.6 * gravity)
  return { force, torque: new Vector3().fromArray(position).sub(centre).cross(force) }
})

const panels = hull.sections.flatMap(({ area, u, v, ru, rv }, i) => {
  const j = (i + 1) % 3,
    k = (i + 2) % 3
  const normal = new Vector3().setComponent(i, 1)
  return [-1, 1].flatMap((a) =>
    [-1, 1].map((b) => {
      const point = new Vector3().setComponent(j, u + a * ru).setComponent(k, v + b * rv)
      const bias = 1 + (0.51 * point.y) / 0.03
      const coefficient = (0.5 * 1000 * area * [0.54, 0.63, 0.4][i] * bias) / 4
      return { i, arm: point.sub(centre).cross(normal), coefficient }
    }),
  )
})

export function loads(
  thrusters: number[],
  flow: Vector3,
  spin: Vector3,
  force: Vector3,
  torque: Vector3,
) {
  force.setScalar(0)
  torque.setScalar(0)
  for (let i = 0; i < motors.length; i++) {
    const duty = thrusters[i]
    const thrust = duty * (1 + (2.6 * (1 - Math.abs(duty))) / (1 + 10 * Math.abs(duty)))
    force.addScaledVector(motors[i].force, thrust)
    torque.addScaledVector(motors[i].torque, thrust)
  }
  for (const { i, arm, coefficient } of panels) {
    const speed = flow.getComponent(i) + spin.dot(arm)
    const drag = -speed * (0.19 + coefficient * Math.abs(speed))
    force.setComponent(i, force.getComponent(i) + drag)
    torque.addScaledVector(arm, drag)
  }
  torque.addScaledVector(spin, -0.022)
  torque.x -= 0.012 * spin.x * Math.abs(spin.x)
  torque.y -= 0.056 * spin.y * Math.abs(spin.y)
  torque.z -= 0.019 * spin.z * Math.abs(spin.z)
  torque.x += (inertia.y - inertia.z) * spin.y * spin.z
  torque.y += (inertia.z - inertia.x) * spin.x * spin.z
  torque.z += (inertia.x - inertia.y) * spin.x * spin.y
}

export function accelerate(force: Vector3, torque: Vector3) {
  force.divide(effectiveMass)
  torque.divide(inertia)
}
