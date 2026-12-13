import * as THREE from 'three'
import { cameraFrame, createCamera } from './camera'
import { createCapture } from './capture'
import { references } from './atlas'
import { createJournal } from './chart'
import { createLog, loadFinds, placeLink, total } from './discoveries'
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
  document.getElementById('notices')!.append(notice)
  window.setTimeout(() => notice.remove(), 6000)
  return notice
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
  addJellies(ocean.submerged, ocean.uniforms)
  const tether = createTether(scene, sim)
  const lamp = new THREE.SpotLight(0xe2f7ff, 32, 10, 0.52, 0.85, 2)
  scene.add(lamp, lamp.target)
  const media = createCapture(canvas, notify)
  const hud = createHud(sim, media)
  const fit = cameraFrame(canvas, document.querySelector('[data-camera-frame]')!)
  const music = createMusic()
  window.addEventListener('pointerdown', music.unlock)
  window.addEventListener('keydown', music.unlock, true)

  const models = createWrecks(ocean.submerged, wetMaterial(ocean.uniforms,'wreck'), sim.wrecks, wetMaterial(ocean.uniforms,'airframe'))
  const found = loadFinds()
  const journal = createJournal(sim,found)
  document.getElementById('log')!.onclick = () => journal.show(hud.paused)
  const observe = createLog(models, (id, count) => {
    music.chime(count,total)
    const toast = notify(references[id][0] + ' · ' + count + ' / ' + total)
    toast.classList.add('achievement')
    toast.insertAdjacentHTML('afterbegin','<small>Achievement unlocked</small>')
    toast.insertAdjacentHTML('beforeend','<br>'+placeLink(id))
    journal.refresh()
  },found)
  const launch = createLaunch(scene, sim, ocean.uniforms.swell.value, music.plunge, hud)
  let exterior: Awaited<ReturnType<typeof import('./vehicle').loadVehicle>> | undefined
  let dirty = true
  async function loadExterior() {
    try {
      const { loadVehicle } = await import('./vehicle')
      exterior = await loadVehicle(scene, ocean.uniforms)
      // Warm submerged materials before impact, while the reflective
      // surface still hides that group from the title camera.
      void renderer.compileAsync(ocean.submerged,view.camera,scene)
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
      notify('Could not load the exterior model.')
    } finally {
      dirty = true
    }
  }

  void loadExterior()

  // Only scale the 3D image. Keep the instrument text at native resolution.
  let quality = 1
  const graphics = document.querySelector<HTMLSelectElement>('#graphics')!
  graphics.onchange = () => {
    quality = graphics.value==='speed' ? .65 : 1
    frameCount = frameTime = 0
    resize()
  }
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
    if (graphics.value!=='auto' || media.recording() || seconds <= 0) return
    frameTime += seconds
    frameCount++
    if (frameTime < .85) return
    const fps = frameCount / frameTime
    if (fps < 45 && quality > .5) {
      quality = Math.max(.5, quality * Math.max(.68, Math.sqrt(fps/54)))
      resize()
    } else if (fps > 57 && quality < 1 && frameTime < 5) {
      // Require a longer stable run before increasing GPU work again.
      return
    } else if (fps > 57 && quality < 1) {
      quality = Math.min(1, quality+.08)
      resize()
    }
    frameCount = frameTime = 0
  }

  let last = performance.now()
  let lastHud = 0
  let nextSurvey = 0
  let remainder = 0
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  // Refresh the pilot image after a resize or camera change.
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
    if (onboard && !launch.active && sim.time >= nextSurvey) {
      observe(camera)
      nextSurvey = sim.time + .1
    }
    // The tracking camera follows the ROV through the surface after impact.
    render(scene, camera, glass, time, onboard || (launch.active && glass.y < .14))
  }

  function frame(now: number) {
    const seconds = Math.min(0.15, Math.max(0, now - last) / 1000)
    last = now
    if (hud.paused) {
      music.update(hud.music,true,-sim.position.y,0)
      requestAnimationFrame(frame)
      return
    }
    if (launch.active) {
      const shot = launch.update(seconds, fit)
      if (shot) {
        music.update(hud.music, false, Math.max(0, -sim.position.y), 0)
        exterior?.(sim, seconds, shot.onboard)
        draw(shot.camera, shot.eye, shot.time, shot.onboard, shot.approach)
        launch.cache(canvas)
        if (exterior) sampleFrame(seconds)
        requestAnimationFrame(frame)
        return
      }
      resize()
      view.center()
      remainder = 0
      nextSurvey = 0
    }
    const before = sim.time
    sampleFrame(seconds)
    remainder += seconds
    const axes = hud.axes()
    while (remainder >= tick) {
      sim.step(tick, axes)
      remainder -= tick
    }
    music.update(hud.music, false, -sim.position.y, sim.workPercent)
    if (dirty || now - lastHud >= 1000 / 30) {
      hud.update()
      lastHud = now
    }
    const onboard = hud.pilot || !exterior
    view.update(sim, onboard, fit(onboard ? 1 : 0))
    exterior?.(sim, sim.time - before, hud.pilot)
    draw(view.camera, view.glass, sim.worldTime, onboard)
    media.afterRender()
    dirty = false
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
