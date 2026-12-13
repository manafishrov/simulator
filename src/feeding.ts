import * as T from 'three'
import { randomSequence } from './terrain.ts'
import type { createWildlife } from './wildlife.ts'

// A hunter crosses the shoal along X. The two halves of the shoal peel
// away to either side in a wave that travels down the school.
export function createFeeding(
  scene: T.Object3D,
  animals: ReturnType<typeof createWildlife>['animals'],
  shape: { near: T.BufferGeometry; far: T.BufferGeometry },
  material: T.Material,
) {
  const random = randomSequence(717)
  const shoal = Array.from({ length: 204 }, (_, i) => {
    const rise = random() * 2 - 1
    return {
      rise,
      radius: Math.sqrt((1 - rise * rise) * random()),
      phase: random() * Math.PI * 2,
      side: i % 2 ? 1 : -1,
      size: 0.16 + random() * 0.11,
    }
  })
  const groups = animals.flatMap(({ bait, id, x, z }) => {
    if (!bait) return []
    const fish = new T.InstancedMesh(shape.near, material, shoal.length)
    fish.position.copy(bait)
    fish.boundingSphere = new T.Sphere(new T.Vector3(), 4.5)
    fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
    fish.visible = false
    scene.add(fish)
    // Staggered followers on the same route keep the gap open.
    const hunters = animals
      .filter((a) => a.id === id && a.x === x && a.z === z)
      .map((a) => a.mesh.position)
    return [{ fish, hunters, last: -Infinity }]
  })
  const pose = new T.Object3D()
  const offset = new T.Vector3()
  const camera = new T.Vector3()
  const velocity = new T.Vector3()
  function update(time: number, eye: T.Vector3) {
    for (const group of groups) {
      const { fish, hunters } = group
      camera.subVectors(eye, fish.position)
      const d2 = camera.lengthSq()
      fish.visible = d2 < 25 ** 2
      if (!fish.visible) continue
      fish.geometry = d2 < 10 ** 2 ? shape.near : shape.far
      const dt = time - group.last
      if (dt === 0) continue
      group.last = time
      const t = time + fish.position.x
      let threat = Infinity
      for (const hunter of hunters) threat = Math.min(threat, hunter.distanceTo(fish.position))
      const radius = 1.45 + 0.15 * Math.sin(t * 0.63)
      const sway = 0.35 * Math.sin(t * 0.48)
      for (let i = 0; i < shoal.length; i++) {
        const f = shoal[i]
        const angle = f.phase + t * (0.79 - 0.27 * f.radius)
        const sin = Math.sin(angle),
          cos = Math.cos(angle)
        const split = 1 - T.MathUtils.smoothstep(threat, 1.5, 4.6 + f.rise)
        const r = f.radius * radius
        pose.position.set(
          r * sin + sway,
          f.rise * 1.08 + 0.19 * Math.sin(2 * angle + t * 0.45),
          r * cos * (0.83 - 0.44 * split) + f.side * split * 1.53,
        )
        // The pilot can drive through the ball and open a second gap.
        offset.subVectors(pose.position, camera)
        const gap = offset.length()
        if (gap < 2) {
          pose.position.addScaledVector(
            offset,
            (1 - T.MathUtils.smoothstep(gap, 0, 2)) / Math.max(0.001, gap),
          )
        }
        // Face the actual escape path, including the return to the school.
        velocity.set(cos, 0, -sin)
        if (dt > 0 && dt < 0.3) {
          offset.fromArray(fish.instanceMatrix.array, i * 16 + 12)
          velocity.addScaledVector(offset.subVectors(pose.position, offset), 9 / dt)
        }
        pose.rotation.set(
          0.44 * Math.sin(angle + t) + f.side * split * 0.48,
          Math.atan2(-velocity.z, velocity.x),
          Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z)),
          'YZX',
        )
        pose.scale.setScalar(f.size)
        pose.updateMatrix()
        fish.setMatrixAt(i, pose.matrix)
      }
      fish.instanceMatrix.needsUpdate = true
    }
  }
  return { schools: groups.map(({ fish }) => fish), update }
}
