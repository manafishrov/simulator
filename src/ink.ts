import { Vector3, Vector4, type Mesh, type SpotLight } from 'three'
import { flowAt } from './physics.ts'
import { obscured } from './visibility.ts'
import type { createWildlife } from './wildlife.ts'

type Animal = ReturnType<typeof createWildlife>['animals'][number]

export function createInk(animals: Animal[], lamp: SpotLight, scenery: Mesh[]) {
  const squids = animals.filter((a) => a.id === 'squid')
  const cloud = new Vector4(0, 0, 0, -1)
  const head = new Vector3(),
    beam = new Vector3(),
    delta = new Vector3()
  const origin = new Vector3(),
    jet = new Vector3(),
    drift = new Vector3()
  let lit: Animal | undefined
  let since = 0,
    released = -Infinity

  function reset() {
    lit = undefined
    released = -Infinity
    cloud.w = -1
    for (const squid of squids) {
      squid.jetAt = -Infinity
      squid.jets = 0
    }
  }

  function inBeam({ mesh }: Animal) {
    if (!mesh.visible) return false
    head
      .set(0.5, -0.1, 0)
      .multiplyScalar(mesh.scale.x)
      .applyQuaternion(mesh.quaternion)
      .add(mesh.position)
    delta.subVectors(head, lamp.position)
    return (
      delta.lengthSq() < 36 &&
      delta.normalize().dot(beam) > Math.cos(0.8 * lamp.angle) &&
      !obscured(lamp.position, head, scenery)
    )
  }

  function update(time: number, worldTime: number, current: number) {
    if (time - released > 45) {
      beam.subVectors(lamp.target.position, lamp.position).normalize()
      const target = lamp.intensity > 0 ? squids.find(inBeam) : undefined
      if (target !== lit) {
        lit = target
        since = time
      } else if (lit && time - since >= 1.2) {
        released = lit.jetAt = time
        lit.jets++
        lit.jetDirection.set(1, 0, 0).applyQuaternion(lit.mesh.quaternion)
        origin
          .set(0.18, -0.29, 0)
          .multiplyScalar(lit.mesh.scale.x)
          .applyQuaternion(lit.mesh.quaternion)
          .add(lit.mesh.position)
        jet.copy(lit.jetDirection).multiplyScalar(0.55).addScaledVector(delta, -1.15)
        lit = undefined
        flowAt(origin.x, origin.y, origin.z, worldTime, current, drift)
      }
    }
    const age = time - released
    if (age >= 12) {
      cloud.w = -1
      return
    }
    head
      .copy(origin)
      .addScaledVector(jet, 1 - Math.exp(-2.2 * age))
      .addScaledVector(drift, age)
    cloud.set(head.x, head.y + 0.035 * age, head.z, age)
  }

  function masks(eye: Vector3, target: Vector3) {
    if (cloud.w < 0 || cloud.w > 8) return false
    const radius = 1.55 * (1 - Math.exp(-1.6 * cloud.w))
    delta.set(cloud.x, cloud.y, cloud.z).sub(eye)
    beam.subVectors(target, eye)
    const t = Math.max(0, Math.min(1, delta.dot(beam) / Math.max(1e-6, beam.lengthSq())))
    return delta.addScaledVector(beam, -t).lengthSq() < radius * radius
  }
  return { cloud, reset, update, masks }
}
