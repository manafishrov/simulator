import * as THREE from 'three'
import { cameraFrame, createCamera } from './camera'
import { createCapture } from './capture'
import { createLog } from './discoveries'
import { createWrecks } from './wrecks'
import { createHud } from './hud'
import { addJellies } from './jellies'
import { createLaunch } from './launch'
import { createLens } from './lens'
import { createMusic } from './music'
import { createOcean, wetMaterial } from './ocean'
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
  const fit = cameraFrame(canvas, document.querySelector('[data-camera-frame]')!)
  const music = createMusic()
  window.addEventListener('pointerdown', music.unlock)
  window.addEventListener('keydown', music.unlock, true)

  const models = createWrecks(scene, wetMaterial(ocean.uniforms,'wreck'), sim.wrecks, wetMaterial(ocean.uniforms,'airframe'))
  const observe = createLog(models, (name, count) => {
    music.chime(count)
    notify(name + ' · ' + count + ' / ' + models.length)
    document.getElementById('finds')!.textContent = count + ' / ' + models.length
  })
  const launch = createLaunch(scene, sim, ocean.uniforms.swell.value, music.plunge)
  document.getElementById('replay')!.onclick = () => {
    document.getElementById('reset')!.click()
    launch.show()
    if (!exterior && !loading) void loadExterior()
  }
  let exterior: Awaited<ReturnType<typeof import('./vehicle').loadVehicle>> | undefined
  let loading = false
  let dirty = true
  async function loadExterior() {
    loading = true
    try {
      const { loadVehicle } = await import('./vehicle')
      exterior = await loadVehicle(scene, ocean.uniforms)
      launch.ready()
    } catch (error) {
      console.error(error)
      hud.pilot = true
      if (launch.active) {
        const button = document.querySelector<HTMLButtonElement>('#deploy')!
        button.textContent = 'Reload model'
        button.disabled = false
        button.onclick = () => location.reload()
        return
      }
      notify('Could not load the exterior model. Press C to try again.')
    } finally {
      dirty = true
      loading = false
    }
  }

  void loadExterior()

  // Only scale the 3D image. Keep the instrument text at native resolution.
  let quality = 1
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt((1440 * 1080) / (width * height)))
    renderer.setDrawingBufferSize(width, height, scale * quality)
    dirty = true
  }
  resize()
  // During the short dolly, reframe the existing buffer each frame.
  // Allocate the final native buffer once the camera has settled.
  new ResizeObserver(() => { if (!launch.active) resize() }).observe(canvas)
  window.addEventListener('resize', resize)
  let frameCount = 0
  let frameTime = 0
  function sampleFrame(seconds: number) {
    if (media.recording()) return
    frameTime += seconds
    frameCount++
    if (frameTime < 2) return
    const fps = frameCount / frameTime
    const minimum = fps < 26 ? .5 : .65
    if (fps < 38 && quality > minimum) {
      quality = Math.max(minimum, quality - 0.15)
      resize()
    }
    frameCount = frameTime = 0
  }

  let last = performance.now()
  let lastHud = 0
  let nextSurvey = 0
  let remainder = 0
  let version = hud.resetVersion
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  // Paused dives still support camera orbit, settings and snapshots.
  const invalidate = () => { dirty = true }
  for (const event of ['keydown', 'click', 'input', 'wheel', 'dblclick']) {
    window.addEventListener(event, invalidate)
  }
  canvas.addEventListener('pointermove', event => { if (event.buttons) invalidate() })

  function draw(camera: THREE.PerspectiveCamera, glass: THREE.Vector3, time: number, onboard: boolean, light = 1) {
    tether(camera)
    lamp.intensity = hud.lights ? 32 * light : 0
    lamp.position.set(0, 0, -0.18).applyQuaternion(sim.orientation).add(sim.position)
    lamp.target.position.set(0, -0.26, -1.18).applyQuaternion(sim.orientation).add(sim.position)
    ocean.update(time, camera, sim.currentSpeed)
    for (const mesh of models) mesh.visible = mesh.geometry.boundingSphere!.distanceToPoint(camera.position) < 30
    if (onboard && !launch.active && !hud.paused && sim.time >= nextSurvey) {
      observe(camera)
      nextSurvey = sim.time + .1
    }
    // The tracking camera follows the ROV through the surface after impact.
    render(scene, camera, glass, time, onboard || (launch.active && glass.y < .14))
  }

  function frame(now: number) {
    if (version !== hud.resetVersion) {
      version = hud.resetVersion
      view.center()
      remainder = 0
      nextSurvey = 0
      last = now
    }
    const seconds = Math.min(0.15, Math.max(0, now - last) / 1000)
    last = now
    if (launch.active) {
      const shot = launch.update(seconds, fit)
      if (shot) {
        music.update(hud.music, false, Math.max(0, -sim.position.y), 0)
        exterior?.(sim, seconds, shot.onboard)
        draw(shot.camera, shot.eye, shot.time, shot.onboard, shot.approach)
        requestAnimationFrame(frame)
        return
      }
      resize()
    }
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
      view.update(sim, onboard, fit(onboard ? 1 : 0))
      exterior?.(sim, sim.time - before, hud.pilot)
      draw(view.camera, view.glass, sim.worldTime, onboard)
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
