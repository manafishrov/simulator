import * as THREE from 'three'
import type { Simulation } from './physics'
export const pilotFov = 71
export function pilotPose(
  sim: Pick<Simulation, 'position' | 'orientation'>,
  near: number,
  glass: THREE.Vector3,
  position: THREE.Vector3,
) {
  glass.set(0, 0, -0.144).applyQuaternion(sim.orientation).add(sim.position)
  position.set(0, 0, near).applyQuaternion(sim.orientation).add(glass)
}

// The app moves the image above the touch controls on portrait screens.
// Use its actual layout rectangle, including safe areas, for the WebGL feed.
export function cameraFrame(canvas: HTMLCanvasElement, image: HTMLElement) {
  let rect = image.getBoundingClientRect()
  let previous = -1
  function fit(amount: number) {
    const width = THREE.MathUtils.lerp(innerWidth, rect.width, amount)
    const height = THREE.MathUtils.lerp(innerHeight, rect.height, amount)
    if (amount !== previous) {
      previous = amount
      canvas.style.left = rect.left * amount + 'px'
      canvas.style.top = rect.top * amount + 'px'
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
    }
    return width / height
  }
  function measure() {
    const next = image.getBoundingClientRect()
    if (!next.width || !next.height) return
    rect = next
    const amount = previous
    previous = -1
    if (amount >= 0) fit(amount)
  }
  new ResizeObserver(measure).observe(image)
  // Touch controls can shift the frame vertically without resizing it.
  new MutationObserver(measure).observe(document.getElementById('hud')!, {
    attributes: true,
    attributeFilter: ['data-touch'],
  })
  window.addEventListener('resize', measure)
  return fit
}

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(pilotFov, 4 / 3, 0.015, 95)
  const glass = new THREE.Vector3()
  function update(sim: Simulation, aspect: number, crop: boolean) {
    const zoom = crop ? 2028 / 1332 : 1
    if (camera.aspect !== aspect || camera.zoom !== zoom) {
      camera.aspect = aspect
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    pilotPose(sim, camera.near, glass, camera.position)
    camera.quaternion.copy(sim.orientation)
  }
  return { camera, glass, update }
}
