import { locale, t } from './i18n'
import { createLossCamera, lossFrame, PressureLimit, type LossCause } from './loss'
import { createLeak } from './leak'
import { conditions, waveScale } from './waves'
import { createSilt } from './silt'
import { createSurveys } from './surveys'
import { createDestinations } from './destinations'
import { revisitDrop } from './drop'
import { loadProfile } from './profile'
import { createFeeding } from './feeding'
import { createDetector } from './detection'
import * as THREE from 'three'
import { cameraFrame, createCamera } from './camera'
import { createCapture } from './capture'
import { references, type Discovery } from './atlas'
import { createJournal } from './journal'
import { createClue } from './clues'
import { createChart } from './chart'
import {
  caveIds,
  caveProgress,
  createLog,
  loadFinds,
  loadSightings,
  placeLink,
  total,
} from './discoveries'
import { pigment } from './caverns'
import { createTrails } from './trails'
import { createWildlife, speciesIds } from './wildlife'
import { createWrecks } from './wrecks'
import { createHud } from './hud'
import { createInk } from './ink'
import { addJellies } from './jellies'
import { createLaunch } from './launch'
import { createLens } from './lens'
import { createMusic } from './music'
import { createOcean, wetMaterial } from './ocean'
import { Simulation } from './physics'
import { atSurface } from './telemetry'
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

async function start() {
  document.documentElement.lang = locale()
  document.title = 'Manafish ' + t('ROV Simulator')
  canvas.setAttribute('aria-label', t('Underwater view from the Manafish simulator'))
  status.textContent = t('Loading Manafish…')
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: devicePixelRatio < 1.4,
    powerPreference: 'high-performance',
  })
  const scene = new THREE.Scene()
  const sim = new Simulation()
  const view = createCamera()
  const outside = createLossCamera()
  const leak = createLeak(scene)
  const fade = document.createElement('div')
  fade.id = 'signal-fade'
  document.body.append(fade)
  let pressure = new PressureLimit()
  let pressureNotice: HTMLElement | undefined
  let loss: { cause: LossCause; depth: number; elapsed: number } | undefined
  const ocean = createOcean(scene, sim.position)
  const { render, prepare } = createLens(renderer, ocean.uniforms.swell.value)
  const jellies = addJellies(ocean.submerged, ocean.uniforms)
  const tether = createTether(scene, sim)
  const lamp = new THREE.SpotLight(0xe2f7ff, 32, 10, 0.52, 0.85, 2)
  scene.add(lamp, lamp.target)
  const profile = loadProfile()
  const media = createCapture(canvas, notify, profile)
  const hud = createHud(sim, media, profile)
  const fit = cameraFrame(canvas, document.querySelector('[data-camera-frame]')!)
  const music = createMusic()
  window.addEventListener('pointerdown', () => music.unlock())
  window.addEventListener('keydown', () => music.unlock(), true)

  const mineral = wetMaterial(ocean.uniforms, 'mineral')
  const airframe = wetMaterial(ocean.uniforms, 'airframe')
  const models = createWrecks(
    ocean.submerged,
    wetMaterial(ocean.uniforms, 'wreck'),
    sim.wrecks,
    airframe,
    mineral,
  )
  const surveys = createSurveys(ocean.submerged, models, sim.wrecks, ocean.uniforms)
  const mural = wetMaterial(ocean.uniforms, 'mineral')
  mural.map = pigment()
  const crystal = wetMaterial(ocean.uniforms, 'gypsum')
  const trails = createTrails(ocean.submerged, airframe, sim.wrecks, mineral, crystal, mural)
  const destinations = createDestinations(
    ocean.submerged,
    sim.wrecks,
    mineral,
    airframe,
    wetMaterial(ocean.uniforms, 'wreck'),
    crystal,
    wetMaterial(ocean.uniforms, 'kelp'),
  )
  const scenery = [...models, ...trails, ...destinations]
  // The tower and life support buoy are visible from the launch camera
  // even while the rest of the seabed is culled above the waves.
  for (const mesh of scenery) {
    mesh.geometry.computeBoundingBox()
    if (mesh.geometry.boundingBox!.max.y > 0) scene.add(mesh)
  }
  const wildlife = createWildlife(
    ocean.submerged,
    (id) => wetMaterial(ocean.uniforms, id),
    scenery,
    mineral,
  )
  const ink = createInk(wildlife.animals, lamp, scenery)
  ocean.uniforms.ink.value = ink.cloud
  const silt = createSilt()
  ocean.uniforms.silt.value = silt.cloud
  const masks = (eye: THREE.Vector3, target: THREE.Vector3) =>
    silt.masks(eye, target) || ink.masks(eye, target)
  const feeding = createFeeding(
    ocean.submerged,
    wildlife.animals,
    ocean.sprats.shape,
    ocean.sprats.material,
  )
  const detect = createDetector([...ocean.schools, ...feeding.schools], hud.profile, masks)
  const found = loadFinds()
  const sightings = loadSightings(found)
  const journal = createJournal(found, sim, canvas, revisit)
  const chart = createChart(sim, found, sightings, revisit)
  function revisit(id: Discovery) {
    const point = revisitDrop(id, found, sightings, wildlife.animals, sim.wrecks)
    if (!point) return
    document.querySelector<HTMLDialogElement>('#journal[open], #chart[open]')?.close()
    launch.start(point)
  }
  document.getElementById('log')!.onclick = () => journal.show()
  const observe = createLog(
    models,
    (id, count) => {
      const caves = caveIds.has(id) ? caveProgress(found) : 0
      music.chime(count, total, caves === 1 || caves === caveIds.size)
      const toast = notify(references[id][0] + ' · ' + count + ' / ' + total)
      toast.classList.add('achievement')
      let label = speciesIds.some((species) => species === id)
        ? t('Wildlife achievement unlocked')
        : t('Achievement unlocked')
      if (caves) {
        const title =
          caves === 1
            ? t('Cave system discovered')
            : caves === caveIds.size
              ? t('Cave survey complete')
              : t('Cave discovery')
        label = title + ' · ' + caves + ' / ' + caveIds.size
      }
      toast.insertAdjacentHTML('afterbegin', `<small>${label}</small>`)
      toast.insertAdjacentHTML('beforeend', '<br>' + placeLink(id))
      journal.refresh()
    },
    found,
    undefined,
    sightings,
    masks,
    (...args) => journal.sight(...args),
    (id) => media.photoPending || journal.needsSight(id),
  )
  const clue = createClue(found, wildlife.animals)
  let initialFinds = found.size
  let powerNotice: HTMLElement | undefined
  function replacePack() {
    hud.telemetry.replacePack()
    powerNotice?.remove()
    powerNotice = notify(t('Surface crew fitted a fresh battery · 100%'))
  }
  const launch = createLaunch(
    scene,
    sim,
    ocean.uniforms.swell.value,
    () => music.plunge(),
    hud,
    clue,
    replacePack,
  )
  let exterior: Awaited<ReturnType<typeof import('./vehicle').loadVehicle>>
  let dirty = true

  // Only scale the 3D image. Keep the instrument text at native resolution.
  let quality = 1
  const weather = document.querySelector<HTMLSelectElement>('#weather')!
  weather.onchange = () => {
    const [waves, light, warmth] = conditions[weather.value as keyof typeof conditions]
    waveScale.value = waves
    ocean.uniforms.sunlight.value = light
    ocean.uniforms.warmth.value = warmth
    launch.invalidate()
  }
  const sound = document.querySelector<HTMLSelectElement>('#sound')!
  sound.onchange = () => {
    music.sound = sound.value === 'on'
  }
  const graphics = document.querySelector<HTMLSelectElement>('#graphics')!
  graphics.onchange = () => {
    quality = graphics.value === 'speed' ? 0.65 : 1
    frameCount = frameTime = 0
    resize()
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const camera = hud.profile.camera
    const pixels = launch.active && !hud.paused ? 1440 * 1080 : camera.width * camera.height
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(pixels / (width * height)))
    renderer.setDrawingBufferSize(width, height, scale * quality)
    dirty = true
  }
  resize()
  // During the short dolly, reframe the existing buffer each frame.
  // Allocate the final native buffer once the camera has settled.
  new ResizeObserver(() => {
    if (!launch.active) resize()
  }).observe(canvas)
  window.addEventListener('resize', resize)
  let frameCount = 0
  let frameTime = 0
  function sampleFrame(seconds: number) {
    if (graphics.value !== 'auto' || media.recording() || seconds <= 0) return
    frameTime += seconds
    frameCount++
    if (frameTime < 0.85) return
    const fps = frameCount / frameTime
    if (fps < 45 && quality > 0.5) {
      quality = Math.max(0.5, quality * Math.max(0.68, Math.sqrt(fps / 54)))
      resize()
    } else if (fps > 57 && quality < 1 && frameTime < 5) {
      // Require a longer stable run before increasing GPU work again.
      return
    } else if (fps > 57 && quality < 1) {
      quality = Math.min(1, quality + 0.08)
      resize()
    }
    frameCount = frameTime = 0
  }

  let last = performance.now()
  let lastHud = 0
  let nextSurvey = 0
  let nextImage = 0
  let remainder = 0
  document.addEventListener('visibilitychange', () => {
    last = performance.now()
  })
  // Refresh instruments promptly after user input.
  const invalidate = (event: Event) => {
    if (!(event instanceof KeyboardEvent && event.repeat)) dirty = true
  }
  for (const event of ['keydown', 'click', 'input']) {
    window.addEventListener(event, invalidate)
  }

  let proximity = 0
  function draw(
    camera: THREE.PerspectiveCamera,
    glass: THREE.Vector3,
    time: number,
    onboard: boolean,
    light = 1,
    flood = 0,
  ) {
    const vehicle = launch.active ? launch.rig : sim
    tether(camera, vehicle)
    ocean.uniforms.hull.value = vehicle.position
    lamp.intensity = hud.lights ? 32 * light : 0
    lamp.position.set(0, 0, -0.18).applyQuaternion(vehicle.orientation).add(vehicle.position)
    lamp.target.position
      .set(0, -0.26, -1.18)
      .applyQuaternion(vehicle.orientation)
      .add(vehicle.position)
    ocean.update(time, camera, sim.currentSpeed)
    const diveTime = launch.active ? launch.diveTime : sim.time + (loss?.elapsed ?? 0)
    if (launch.active) {
      ink.reset()
      silt.reset()
    } else {
      silt.update(sim)
      surveys(camera.position)
      ink.update(sim.time, sim.worldTime, sim.currentSpeed)
    }
    proximity = wildlife.update(diveTime, camera.position, launch.active ? undefined : sim)
    ocean.uniforms.whaleShade.value = wildlife.shadow
    music.whale = wildlife.whale
    jellies(launch.active ? -1 : diveTime, camera.position)
    feeding.update(diveTime, camera.position)
    for (const mesh of scenery)
      mesh.visible =
        (mesh.geometry.boundingBox ?? mesh.geometry.boundingSphere!).distanceToPoint(
          camera.position,
        ) < (mesh.parent === scene && camera.position.y > -2.6 ? 95 : 30)
    if (onboard && !loss && !launch.active && (sim.time >= nextSurvey || media.photoPending)) {
      chart.sample(sim.position)
      observe(camera, wildlife.animals, scenery)
      nextSurvey = sim.time + 0.1
    }
    // The tracking camera follows the ROV through the surface after impact.
    render(
      scene,
      camera,
      glass,
      time,
      onboard || (launch.active && glass.y < 0.14),
      hud.profile.camera,
      flood,
    )
    if (!launch.active && !loss) detect(camera)
  }

  // Take one clean pilot frame when pausing for the layout editor. A
  // WebGL back buffer is discarded after presentation, so redraw it once.
  const still = document.createElement('canvas')
  still.id = 'pilot-still'
  still.width = 0
  still.hidden = true
  document.body.append(still)
  const menu = hud.onPause
  hud.onPause = (paused) => {
    media.pause(paused)
    if (paused) journal.save()
    still.width = 0
    if (paused && !loss) {
      render(scene, view.camera, view.glass, sim.worldTime, true, hud.profile.camera)
      still.width = 768
      still.height = 576
      still.getContext('2d')!.drawImage(canvas, 0, 0, 768, 576)
    }
    menu(paused)
    if (!paused) resize()
  }
  const settings = document.querySelector<HTMLDialogElement>('#options')!
  settings.addEventListener('close', () => {
    if (exterior.customize()) launch.invalidate()
    if (hud.paused && launch.needsCache) {
      const shot = launch.update(0, () => innerWidth / innerHeight)!
      exterior.launch(launch.rig, 0, false)
      tether(shot.camera, launch.rig)
      ocean.update(shot.time, shot.camera, sim.currentSpeed)
      renderer.setSize(innerWidth, innerHeight, false)
      renderer.render(scene, shot.camera)
      launch.cache(canvas)
    }
    resize()
  })
  function loseSignal(cause: LossCause) {
    loss = { cause, depth: -sim.position.y, elapsed: 0 }
    hud.disablePilot()
    hud.finishRecording()
    journal.end()
    document.getElementById('notices')!.replaceChildren()
    music.failure(cause)
  }

  function ending(seconds: number) {
    if (!loss) return
    const flooded = loss.cause === 'pressure'
    remainder += seconds
    while (remainder >= tick) {
      sim.drift(tick, flooded)
      remainder -= tick
      loss.elapsed += tick
    }
    const shot = lossFrame(loss.cause, loss.elapsed)
    fade.style.opacity = String(shot.fade)
    if (shot.done) {
      leak(sim, 0)
      launch.endDive(loss.cause, loss.depth, chart.distance, found.size - initialFinds)
      loss = undefined
      fade.style.opacity = '0'
      fade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1050, easing: 'ease-out' })
      return
    }
    if (flooded) leak(sim, loss.elapsed)
    if (shot.onboard) {
      const { cropFov, width } = hud.profile.camera
      view.update(sim, fit(1), cropFov && width < 1440)
      draw(view.camera, view.glass, sim.worldTime, true, shot.light, shot.flood)
    } else {
      if (canvas.classList.contains('pilot')) {
        canvas.classList.remove('pilot')
        outside.choose(sim)
        fit(0)
        resize()
      }
      const camera = outside.update(sim, fit(0), shot.pullback)
      exterior.launch(sim, seconds, false)
      draw(camera, camera.position, sim.worldTime, false, shot.light)
    }
    music.update(hud.music, false, sim.position, 0, false, 0, shot.onboard ? 0 : shot.fade)
  }

  function frame(now: number) {
    if (settings.open && exterior.customize()) launch.invalidate()
    const seconds = Math.min(0.15, Math.max(0, now - last) / 1000)
    last = now
    if (hud.paused) {
      music.update(hud.music, true, sim.position, 0)
      requestAnimationFrame(frame)
      return
    }
    if (document.hidden || settings.open) {
      requestAnimationFrame(frame)
      return
    }
    if (loss) {
      ending(seconds)
      requestAnimationFrame(frame)
      return
    }
    if (launch.active) {
      if (canvas.classList.contains('pilot')) resize()
      const shot = launch.update(seconds, fit)
      if (shot) {
        music.update(hud.music, false, launch.rig.position, 0, true)
        canvas.classList.remove('pilot')
        exterior.launch(launch.rig, seconds, shot.onboard, shot.aperture)
        draw(shot.camera, shot.eye, shot.time, shot.onboard, shot.approach)
        launch.cache(canvas)
        sampleFrame(seconds)
        requestAnimationFrame(frame)
        return
      }
      resize()
      canvas.classList.add('pilot')
      chart.begin(sim.position)
      journal.begin()
      initialFinds = found.size
      powerNotice?.remove()
      pressureNotice?.remove()
      pressure = new PressureLimit()
      hud.telemetry.beginDive()
      hud.telemetry.update(sim, profile, hud.lights)
      remainder = 0
      nextSurvey = 0
    }
    sampleFrame(seconds)
    remainder += seconds
    const axes = hud.axes()
    while (remainder >= tick) {
      sim.step(tick, axes)
      hud.telemetry.update(sim, profile, hud.lights)
      remainder -= tick
      const event = hud.telemetry.powerEvent(sim)
      const depth = pressure.update(-sim.position.y, tick)
      if (event === 'lost' || depth === 'breach') {
        loseSignal(event === 'lost' ? 'battery' : 'pressure')
        requestAnimationFrame(frame)
        return
      }
      if (depth) {
        pressureNotice?.remove()
        if (depth === 'approach')
          pressureNotice = notify(t('Approaching the simulated 100 m housing limit.'))
        if (depth === 'ascend')
          pressureNotice = notify(t('Over 100 m · Ascend now to prevent flooding.'))
      }
      if (event === 'recovered') replacePack()
      else if (event) {
        powerNotice?.remove()
        const action = atSurface(sim)
          ? 'Pause'
          : event <= 15
            ? 'Surface now and pause'
            : 'Surface and pause'
        powerNotice = notify(
          t('Battery {charge}% · {action} to swap batteries.', {
            charge: event,
            action: t(action),
          }),
        )
      }
    }
    const reserve = 1 - THREE.MathUtils.smoothstep(hud.telemetry.charge, 0, 15)
    music.update(
      hud.music,
      false,
      sim.position,
      sim.workPercent,
      false,
      Math.max(proximity, reserve),
    )
    if (dirty || now - lastHud >= 1000 / 30) {
      hud.update()
      launch.updateHint()
      lastHud = now
    }
    // Camera cadence is independent of controller, pressure and physics clocks.
    if (!dirty && now < nextImage - 0.5) {
      requestAnimationFrame(frame)
      return
    }
    const { cropFov, width, framerate } = hud.profile.camera
    const interval = 1000 / framerate
    nextImage = (dirty || now - nextImage > interval ? now : nextImage) + interval
    view.update(sim, fit(1), cropFov && width < 1440)
    exterior.instruments()
    draw(view.camera, view.glass, sim.worldTime, true)
    journal.frame(media.afterRender())
    dirty = false
    requestAnimationFrame(frame)
  }

  // Start the animation clock only once the complete opening frame is on the canvas.
  try {
    const { loadVehicle } = await import('./vehicle')
    exterior = await loadVehicle(scene, ocean.uniforms, hud.profile)
    status.textContent = t('Preparing the dive…')
    await prepare(scene, view.camera)
    // The first draw also uploads the local terrain and texture buffers.
    // Exercise the splash and wet port before starting the launch clock.
    const shot = launch.splashFrame()
    exterior.launch(launch.rig, 0, false)
    renderer.setScissor(0, 0, 1, 1)
    renderer.setScissorTest(true)
    try {
      draw(shot.camera, shot.eye, shot.time, false, 0)
      renderer.render(scene, shot.camera)
    } finally {
      renderer.setScissorTest(false)
    }
    // Replace the scissored warm-up in the same browser frame.
    const title = launch.update(0, fit)!
    exterior.launch(launch.rig, 0, false)
    draw(title.camera, title.eye, title.time, false, 0)
    launch.cache(canvas)
  } catch (error) {
    console.error(error)
    launch.failed()
    return
  } finally {
    status.remove()
  }
  last = performance.now()
  requestAnimationFrame(frame)
}

start().catch((error) => {
  console.error(error)
  status.textContent = canvas.getContext('webgl2')
    ? t('Could not start the dive. Reload the simulator to try again.')
    : t('Manafish needs WebGL 2. Enable hardware acceleration in your browser and reload.')
})
