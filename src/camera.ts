import * as THREE from 'three'
import type { Simulation } from './physics'
import { floorAt, rocks } from './terrain'

const { clamp, DEG2RAD } = THREE.MathUtils

export const pilotFov = 71
export function pilotPose(sim: Simulation, near: number, glass: THREE.Vector3, position: THREE.Vector3) {
  glass.set(0, 0, -.144).applyQuaternion(sim.orientation).add(sim.position)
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
  window.addEventListener('resize', measure)
  return fit
}

export function createCamera(canvas: HTMLCanvasElement) {
  const camera = new THREE.PerspectiveCamera(58, 1, 0.015, 95)
  const compact = matchMedia('(pointer: coarse) and (max-height: 555px)')
  const bearing = new THREE.Vector3()
  const glass = new THREE.Vector3()
  let azimuth = 0, elevation = 0.36, distance = 1.03
  let pilot = false
  let drag: PointerEvent | undefined

  function center() {
    azimuth = 0
    elevation = 0.36
    distance = 1.03
  }

  canvas.addEventListener('pointerdown', event => {
    if (pilot || drag || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    drag = event
  })
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.pointerId) return
    azimuth -= (event.clientX - drag.clientX) * 0.006
    elevation = clamp(elevation + (event.clientY - drag.clientY) * 0.006, -1.3, 1.45)
    drag = event
  })
  canvas.addEventListener('lostpointercapture', () => { drag = undefined })
  canvas.addEventListener('dblclick', center)
  canvas.addEventListener('wheel', event => {
    if (pilot || event.ctrlKey) return
    event.preventDefault()
    distance = clamp(distance * Math.exp(event.deltaY * 0.001), 0.55, 4)
  }, { passive: false })

  function update(sim: Simulation, onboard: boolean, aspect: number) {
    if (camera.aspect !== aspect || pilot !== onboard) {
      pilot = onboard
      canvas.classList.toggle('pilot', pilot)
      camera.aspect = aspect
      camera.fov = pilot ? pilotFov : 58
      camera.updateProjectionMatrix()
    }
    // Keep tracking the physical port in chase view so returning to the
    // onboard feed doesn't trigger a second wash across the lens.
    pilotPose(sim, camera.near, glass, camera.position)
    if (pilot) {
      camera.quaternion.copy(sim.orientation)
      return
    }

    // Orbit the hull with a level horizon. Pull the camera in when backed
    // against a reef, rather than looking through the far side of the rock.
    const yaw = azimuth - sim.heading * DEG2RAD
    const tilt = clamp(elevation - sim.pitch * DEG2RAD * 0.7, -1.42, 1.46)
    bearing.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt))
    const desired = distance * Math.max(1, 0.93 / aspect)
    let radius = desired
    for (const rock of rocks) {
      const x = (sim.position.x - rock.x) / (rock.rx + 0.08)
      const y = (sim.position.y - rock.y) / (rock.ry + 0.08)
      const z = (sim.position.z - rock.z) / (rock.rz + 0.08)
      const u = bearing.x / (rock.rx + 0.08)
      const v = bearing.y / (rock.ry + 0.08)
      const w = bearing.z / (rock.rz + 0.08)
      const a = u*u + v*v + w*w, b = x*u + y*v + z*w
      const disc = b*b - a*(x*x + y*y + z*z - 1)
      if (b < 0 && disc >= 0) radius = Math.min(radius, (-b - Math.sqrt(disc)) / a)
    }
    camera.position.copy(sim.position).addScaledVector(bearing, Math.max(0.31, radius))
    camera.position.y = Math.max(camera.position.y, floorAt(camera.position.x, camera.position.z) + 0.12)
    camera.lookAt(sim.position)
    // Keep the entire vehicle above the centre telemetry block on short touch displays.
    camera.rotateX(compact.matches ? 0.045 : 0.165)
  }
  return { camera, glass, center, update }
}
