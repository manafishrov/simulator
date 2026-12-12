import * as THREE from 'three'
import { createCamera } from './camera'
import { createHud } from './hud'
import { createOcean } from './ocean'
import { Simulation } from './physics'
import { loadVehicle } from './vehicle'

const status = document.querySelector<HTMLElement>('#status')!
const canvas = document.querySelector<HTMLCanvasElement>('#ocean')!
const tick = 1 / 120

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new THREE.Scene()
  const sim = new Simulation()
  const view = createCamera(canvas)
  const ocean = createOcean(scene, sim.position)
  const vehicle = await loadVehicle(scene, ocean.uniforms)
  const hud = createHud(sim)
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(3200000 / (width * height))))
    renderer.setSize(width, height, false)
  }
  resize()
  new ResizeObserver(resize).observe(canvas)

  let last = performance.now()
  let remainder = 0
  let version = hud.resetVersion
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  function frame(now: number) {
    if (version !== hud.resetVersion) {
      version = hud.resetVersion
      view.center()
      remainder = 0
      last = now
    }
    const seconds = Math.min(0.15, Math.max(0, now - last) / 1000)
    last = now
    const before = sim.time
    if (!hud.paused) {
      remainder += seconds
      const axes = hud.axes()
      while (remainder >= tick) {
        sim.step(tick, axes)
        remainder -= tick
      }
    }
    view.update(sim, hud.pilot)
    vehicle(sim, sim.time - before, hud.pilot, hud.lights)
    ocean.update(sim.time, view.camera, sim.currentSpeed)
    hud.update()
    renderer.render(scene, view.camera)
    requestAnimationFrame(frame)
  }
  frame(last)
  status.remove()
}

start().catch(error => {
  console.error(error)
  status.textContent = canvas.getContext('webgl2')
    ? 'Could not load the dive. Check your connection to the simulator and reload.'
    : 'Manafish needs WebGL 2. Enable hardware acceleration in your browser and reload.'
})
