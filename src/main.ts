import * as THREE from 'three'
import { createCamera } from './camera'
import { createCapture } from './capture'
import { createHud } from './hud'
import { addJellies } from './jellies'
import { createLens } from './lens'
import { createMusic } from './music'
import { createOcean } from './ocean'
import { Simulation } from './physics'
import { createTether } from './tether'

const status = document.querySelector<HTMLElement>('#status')!
const canvas = document.querySelector<HTMLCanvasElement>('#ocean')!
const tick = 1 / 120

function notify(message: string) {
  const notice = document.createElement('div')
  notice.className = 'notice'
  notice.role = 'status'
  notice.textContent = message
  document.body.append(notice)
  window.setTimeout(() => notice.remove(), 3500)
}

function start() {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: devicePixelRatio < 1.4, powerPreference: 'high-performance',
  })
  const scene = new THREE.Scene()
  const sim = new Simulation()
  const view = createCamera(canvas)
  const ocean = createOcean(scene, sim.position)
  const render = createLens(renderer, ocean.uniforms.swell.value)
  addJellies(scene, ocean.uniforms)
  const tether = createTether(scene, sim)
  const lamp = new THREE.SpotLight(0xe2f7ff, 32, 10, 0.52, 0.85, 2)
  scene.add(lamp, lamp.target)
  const media = createCapture(canvas, notify)
  const hud = createHud(sim, media)
  const music = createMusic()
  window.addEventListener('pointerdown', music.unlock)
  window.addEventListener('keydown', music.unlock)

  // The camera is inside the ROV. Only fetch and decode the exterior if
  // the pilot switches to chase view. The live feed continues while it loads.
  let exterior: Awaited<ReturnType<typeof import('./vehicle').loadVehicle>> | undefined
  let loading = false
  let dirty = true
  async function loadExterior() {
    loading = true
    try {
      const { loadVehicle } = await import('./vehicle')
      exterior = await loadVehicle(scene, ocean.uniforms)
    } catch (error) {
      console.error(error)
      hud.pilot = true
      notify('Could not load the exterior model. Press C to try again.')
    } finally {
      dirty = true
      loading = false
    }
  }

  // Only scale the 3D image. Keep the instrument text at native resolution.
  let quality = 1
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(2_200_000 / (width * height)))
    renderer.setDrawingBufferSize(width, height, scale * quality)
    dirty = true
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  let frameCount = 0
  let frameTime = 0
  function sampleFrame(seconds: number) {
    if (media.recording()) return
    frameTime += seconds
    frameCount++
    if (frameTime < 2) return
    const fps = frameCount / frameTime
    if (fps < 38 && quality > 0.65) {
      quality = Math.max(0.65, quality - 0.15)
      resize()
    }
    frameCount = frameTime = 0
  }

  let last = performance.now()
  let lastHud = 0
  let remainder = 0
  let version = hud.resetVersion
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  // Paused dives still support camera orbit, settings and snapshots.
  const invalidate = () => { dirty = true }
  for (const event of ['keydown', 'click', 'input', 'wheel', 'dblclick']) {
    window.addEventListener(event, invalidate)
  }
  canvas.addEventListener('pointermove', event => { if (event.buttons) invalidate() })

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
      sampleFrame(seconds)
      remainder += seconds
      const axes = hud.axes()
      while (remainder >= tick) {
        sim.step(tick, axes)
        remainder -= tick
      }
    }
    music.update(hud.music, hud.paused, -sim.position.y, sim.workPercent)
    if (dirty || now - lastHud >= (hud.paused ? 1000 : 1000 / 30)) {
      hud.update()
      lastHud = now
    }
    if (!hud.paused || dirty) {
      if (!hud.pilot && !exterior && !loading) void loadExterior()
      const onboard = hud.pilot || !exterior
      view.update(sim, onboard)
      exterior?.(sim, sim.time - before, hud.pilot)
      tether(view.camera)
      lamp.intensity = hud.lights ? 32 : 0
      lamp.position.set(0, 0, -0.18).applyQuaternion(sim.orientation).add(sim.position)
      lamp.target.position.set(0, -0.26, -1.18).applyQuaternion(sim.orientation).add(sim.position)
      ocean.update(sim.time, view.camera, sim.currentSpeed)
      render(scene, view.camera, view.glass, sim.time, onboard)
      media.afterRender()
      dirty = false
    }
    requestAnimationFrame(frame)
  }
  frame(last)
  status.remove()
}

try {
  start()
} catch (error) {
  console.error(error)
  status.textContent = canvas.getContext('webgl2')
    ? 'Could not start the dive. Reload the simulator to try again.'
    : 'Manafish needs WebGL 2. Enable hardware acceleration in your browser and reload.'
}
