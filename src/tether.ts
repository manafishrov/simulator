import * as THREE from 'three'
import type { Simulation } from './physics'

// The line can cross the lens when the ROV turns back toward the surface
// anchor. Keep it independent of the optional exterior model.
export function createTether(scene: THREE.Scene, sim: Simulation) {
  const path = new THREE.CatmullRomCurve3()
  const sides = 8
  const rings = 256
  const tube = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(new Float32Array((rings + 1) * sides * 3), 3)
  const normal = new THREE.BufferAttribute(new Float32Array(position.array.length), 3)
  const indices = []
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j
      const b = i * sides + ((j + 1) % sides)
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  tube.setIndex(indices)
  tube.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage))
  tube.setAttribute('normal', normal.setUsage(THREE.DynamicDrawUsage))
  const cable = new THREE.Mesh(
    tube,
    new THREE.MeshStandardMaterial({
      color: 0xffb51c,
      roughness: 0.52,
      emissive: 0x341200,
    }),
  )
  cable.frustumCulled = false
  scene.add(cable)

  const point = new THREE.Vector3(),
    ahead = new THREE.Vector3()
  const tangent = new THREE.Vector3(),
    radial = new THREE.Vector3()
  const side = new THREE.Vector3(),
    up = new THREE.Vector3()
  const lead = new THREE.Vector3()
  const angles = Array.from({ length: sides }, (_, i) => (i * Math.PI * 2) / sides)

  // The solver mutates these nodes in place, including on reset.
  let nodes = sim.tether
  path.points = [nodes[0], lead, ...nodes.slice(1)]
  const freeNodes = nodes.length
  const forward = new THREE.Vector3()
  return (camera: THREE.Camera, vehicle: Pick<Simulation, 'tether' | 'orientation'> = sim) => {
    if (nodes !== vehicle.tether) {
      nodes = vehicle.tether
      path.points =
        nodes.length > freeNodes ? nodes.slice(-freeNodes) : [nodes[0], lead, ...nodes.slice(1)]
    }
    camera.getWorldDirection(forward)
    const plane = camera.position.dot(forward) - 0.05
    cable.visible = nodes.some((node) => node.dot(forward) >= plane)
    if (!cable.visible) return
    lead.set(0, 0.03, 0).applyQuaternion(vehicle.orientation).add(nodes[0])
    up.set(0, 0, 1).applyQuaternion(vehicle.orientation)
    // Interpolate only the free span. A spline through a door frame can
    // overshoot the contact by metres when the next bend is far away.
    const guided = Math.max(0, nodes.length - freeNodes)
    const count = Math.min(rings, 144 + guided)
    tube.setDrawRange(0, count * sides * 6)
    point.copy(nodes[0])
    // Transport each cross-section along the curve, reusing the buffers every frame.
    for (let i = 0; i <= count; i++) {
      if (i < count) {
        // Concentrate samples where the cable bends around the connector.
        if (i < guided) ahead.copy(nodes[i + 1])
        else {
          const t = (i + 1 - guided) / (count - guided)
          path.getPoint(t * (0.18 + 0.82 * t), ahead)
        }
        tangent.subVectors(ahead, point).normalize()
        side.crossVectors(up, tangent)
        if (side.lengthSq() < 1e-10) side.set(1, 0, 0).projectOnPlane(tangent)
        if (side.lengthSq() < 1e-10) side.set(0, 1, 0).projectOnPlane(tangent)
        side.normalize()
        up.crossVectors(tangent, side)
      }
      for (let j = 0; j < sides; j++) {
        const index = i * sides + j
        radial
          .copy(side)
          .multiplyScalar(Math.cos(angles[j]))
          .addScaledVector(up, Math.sin(angles[j]))
        normal.setXYZ(index, radial.x, radial.y, radial.z)
        radial.multiplyScalar(0.0045).add(point)
        position.setXYZ(index, radial.x, radial.y, radial.z)
      }
      point.copy(ahead)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}
