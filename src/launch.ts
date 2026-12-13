import * as T from 'three'
import type { LossCause } from './loss'
import type { createClue } from './clues'
import { randomDrop } from './drop.ts'
import type { createHud } from './hud'
import { pilotFov, pilotPose } from './camera'
import { connector, type Simulation } from './physics'
import { randomSequence } from './terrain'
import { atSurface } from './telemetry'
import { surfaceAt } from './waves'
import './launch.css'

const impact = 1.16
const finish = impact + 5.8
const smooth = T.MathUtils.smoothstep

// The first spray follows ballistic arcs. The second cloud is air entrained
// by the falling frame, slowing in water and rising back into the swell.
function splash(scene: T.Scene, swell: T.Texture) {
  const random = randomSequence(270)
  const count = 2100
  const geometry = new T.BufferGeometry()
  const positions = new T.Float32BufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; i++) positions.setXYZ(i, random(), random(), random())
  geometry.setAttribute('position', positions)
  const elapsed = { value: -1 }
  const particles = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { elapsed },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float elapsed;
      varying float fade;
      void main() {
        vec2 dir = vec2(cos(position.x*6.2832),sin(position.x*6.2832));
        float f = position.y, s = position.z;
        float t = max(0., elapsed - .09*s);
        vec3 p;
        if (gl_VertexID < 1180) {
          p.xz = dir * (.12 + .09*f + t*(.3+s));
          p.y = t*(.38 + 2.48*f) - 4.905*t*t;
          fade = smoothstep(-.09,.01,p.y) * (1.-smoothstep(.19,.64,t));
        } else {
          p.xz = dir * (.06 + .16*s + .12*t*f + .026*sin(13.*t+s*80.));
          p.y = -(1.-exp(-3.*t))*(.27 + f*1.75) + (.15+s*.49)*t;
          fade = smoothstep(.0,.16,t)*(1.-smoothstep(-.08,.0,p.y))*(1.-smoothstep(1.25,2.7,t));
        }
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((1.8+8.*s*s)/max(.05,-eye.z),1.,48.);
      }`,
      fragmentShader: `
      varying float fade;
      void main() {
        vec2 p = gl_PointCoord-.5;
        float d = length(p);
        float gleam = exp(-110.*dot(p+vec2(.19,.21),p+vec2(.19,.21)));
        float rim = smoothstep(.22,.45,d);
        gl_FragColor = vec4(.72+gleam,.91,1.,fade*(.17+.48*rim+.82*gleam)*(1.-smoothstep(.39,.5,d)));
      }`,
    }),
  )
  particles.frustumCulled = false
  particles.renderOrder = 11
  scene.add(particles)
  const foam = new T.Mesh(
    new T.PlaneGeometry(1, 1, 224, 16),
    new T.ShaderMaterial({
      uniforms: { elapsed, swell: { value: swell } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
      uniform float elapsed;
      uniform sampler2D swell;
      varying vec2 sheet;
      varying float opacity;
      void main() {
        float a = uv.x*6.283185, t = max(0.,elapsed);
        sheet = uv * vec2(4.,.55);
        float ripple = texture2D(swell,sheet*.5).r-.5;
        float tooth = .58+.09*cos(7.*a)+.076*sin(15.*a)+.26*ripple;
        float lip = max(.0, t*(2.61*tooth-4.905*t));
        float r = .08 + t*(.74+.09*cos(5.*a)) + uv.y*.16 + lip*uv.y*.27 + .048*ripple;
        vec3 p = vec3(cos(a)*r, lip*uv.y*uv.y + .023*ripple + .006, sin(a)*r);
        opacity = (.64+.22*uv.y)*(1.-smoothstep(.21,.48,t));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform sampler2D swell;
      uniform float elapsed;
      varying vec2 sheet;
      varying float opacity;
      void main() {
        vec2 uv = sheet - vec2(0.,elapsed*.39);
        vec3 fleck = texture2D(swell,uv).rgb;
        float foam = texture2D(swell,uv*2.+.06*fleck.rb).r;
        float edge = smoothstep(.23,.55,sheet.y);
        float film = smoothstep(.12,.61,.36*fleck.r+.59*foam+.25*fleck.b-.38*edge);
        vec3 color = mix(vec3(.28,.65,.74),vec3(.97,1.,1.),foam+.35*fleck.b);
        gl_FragColor = vec4(color,opacity*film);
      }`,
    }),
  )
  foam.renderOrder = 11
  scene.add(foam)
  return (age: number, height = 0, x = 0, z = 0) => {
    foam.visible = age >= 0 && age < 0.65
    foam.position.set(x, height, z)
    particles.position.copy(foam.position)
    particles.visible = age >= 0 && age < 2.7
    elapsed.value = age
  }
}

export function createLaunch(
  scene: T.Scene,
  sim: Simulation,
  swell: T.Texture,
  onImpact: () => void,
  controls: ReturnType<typeof createHud>,
  clue: ReturnType<typeof createClue>,
  replacePack: () => void,
) {
  const hud = document.getElementById('hud')!
  const title = document.createElement('section')
  title.id = 'launch'
  title.innerHTML = `
    <div class="brand"><img src="/icon.png" alt="">ROV Simulator</div>
    <div class="titles">
      <div class="location"><span id="state">Open water</span></div>
      <h1>Manafish</h1>
      <p id="report" hidden></p>
      <div id="clue" hidden aria-live="polite"><strong></strong><p></p></div>
      <div class="launch-actions">
      <button id="resume" hidden>Resume dive</button>
      <button id="swap" hidden>Swap battery</button>
      <button id="deploy" disabled>Launch ROV
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M12 3v17m-7-7 7 7 7-7"/>
        </svg>
      </button>
      <button id="hint" role="switch" aria-checked="false" aria-controls="clue pilot-clue">
        <span aria-hidden="true"></span>Dive hints
      </button>
      </div>
    </div>`
  document.body.append(title)
  const deploy = title.querySelector<HTMLButtonElement>('#deploy')!
  const resume = title.querySelector<HTMLButtonElement>('#resume')!
  const swap = title.querySelector<HTMLButtonElement>('#swap')!
  const report = title.querySelector<HTMLElement>('#report')!
  let lost: LossCause | undefined
  let lossDepth = 0
  const hint = title.querySelector<HTMLButtonElement>('#hint')!
  const panel = title.querySelector<HTMLElement>('#clue')!
  const pilotClue = hud.querySelector<HTMLElement>('#pilot-clue')!
  const arrow = pilotClue.querySelector('i')!
  const course = pilotClue.querySelector('strong')!
  const description = pilotClue.querySelector('p')!
  let hints = false
  let nextHint = 0

  function showClue() {
    // The drop point isn't final until launch. Only preview an active dive.
    const preview = hints && controls.paused && !lost
    panel.hidden = !preview
    title.querySelector('h1')!.hidden = preview
    if (preview) {
      const { course, text } = clue.read(sim.position)
      panel.querySelector('strong')!.textContent = course
      panel.querySelector('p')!.textContent = text
    }
  }
  hint.onclick = () => {
    hints = !hints
    hint.setAttribute('aria-checked', String(hints))
    if (!hints) clue.reset()
    showClue()
  }
  function updateHint() {
    if (!hints || sim.time < nextHint) return
    nextHint = sim.time + 0.1
    const reading = clue.read(sim.position, sim.heading)
    if (course.textContent !== reading.course) course.textContent = reading.course
    if (description.textContent !== reading.text) description.textContent = reading.text
    arrow.hidden = reading.turn === undefined
    if (reading.turn !== undefined) arrow.style.rotate = reading.turn + 'deg'
    pilotClue.hidden = false
  }

  const still = document.createElement('canvas')
  still.id = 'postcard'
  title.append(document.getElementById('extras')!)
  document.body.append(still)
  let origin = randomDrop()
  let overhead = false
  // The launch rig can be redrawn after a model edit without touching a
  // paused vehicle, controller or cable.
  const rig = {
    position: new T.Vector3(),
    orientation: new T.Quaternion(),
    thrusters: Array<number>(8).fill(0),
    tether: sim.tether.map(() => new T.Vector3()),
  }
  const spray = splash(scene, swell)
  const camera = new T.PerspectiveCamera(46, 1, 0.015, 95)
  let rolling = false,
    elapsed = 0,
    waterTime = 0
  const eye = new T.Vector3()
  const port = new T.Vector3()
  const aim = new T.Vector3()
  const attachment = new T.Vector3()

  function menu(paused: boolean) {
    hud.setAttribute('data-menu', '')
    title.hidden = false
    title.inert = deploy.disabled
    rolling = false
    elapsed = 0
    title.classList.remove('rolling')
    const canResume = paused && !lost
    title.classList.toggle('paused', canResume)
    title.classList.toggle('lost', !!lost)
    title.querySelector('#state')!.textContent = lost
      ? `${lost === 'battery' ? 'Battery depleted' : 'Housing flooded'} at ${lossDepth.toFixed(1)} m`
      : paused ? `Dive paused · ${Math.ceil(controls.telemetry.charge)}% charge` : 'Open water'
    deploy.firstChild!.textContent = paused ? 'New dive' : 'Launch ROV'
    report.hidden = !lost
    still.hidden = !paused
    resume.hidden = !canResume
    swap.hidden = !canResume || !atSurface(sim)
    pilotClue.hidden = true
    nextHint = 0
    showClue()
    spray(-1)
  }
  controls.onPause = (paused) => {
    if (paused) menu(true)
    else {
      resume.blur()
      title.hidden = still.hidden = true
      hud.removeAttribute('data-menu')
    }
  }
  resume.onclick = controls.togglePause
  swap.onclick = () => {
    replacePack()
    controls.togglePause()
  }
  function endDive(cause: LossCause, depth: number, distance: number, finds: number) {
    lost = cause
    lossDepth = depth
    const duration = Math.floor(sim.time + 1e-8)
    const seconds = String(duration % 60).padStart(2, '0')
    report.textContent = `${Math.floor(duration / 60)}:${seconds} underwater · ${Math.round(distance)} m travelled · ${finds} new ${finds === 1 ? 'find' : 'finds'}`
    controls.togglePause()
  }
  function done() {
    title.hidden = true
    hud.removeAttribute('data-menu')
    spray(-1)
    sim.reset(waterTime, origin.x, origin.z, overhead)
  }
  function start(point?: { x: number; z: number }) {
    if (deploy.disabled || rolling) return
    if (controls.paused) {
      lost = undefined
      controls.finishRecording()
      controls.togglePause()
      menu(false)
      origin = point ?? randomDrop()
    } else if (point) origin = point
    clue.reset()
    overhead = !!point
    rolling = true
    title.classList.add('rolling')
    title.inert = true
  }
  deploy.onclick = () => start()
  window.addEventListener(
    'keydown',
    (event) => {
      if (title.hidden || event.altKey || event.ctrlKey || event.metaKey || event.code === 'Tab') return
      if (title.inert) {
        event.preventDefault()
        return
      }
      if (document.querySelector('dialog[open]')) return
      if (event.repeat) return
      if (event.code === 'Escape' && controls.paused) {
        event.preventDefault()
        if (!lost) controls.togglePause()
      } else if (event.code === 'KeyM' || event.code === 'KeyH') {
        document.getElementById(event.code === 'KeyM' ? 'music' : 'help')?.click()
      } else if (event.target === document.body && (event.code === 'Enter' || event.code === 'Space')) {
        event.preventDefault()
        if (controls.paused && !lost) controls.togglePause()
        else deploy.click()
      }
    },
    true,
  )
  menu(false)

  // Save one fully rendered opening frame while its WebGL buffer is live.
  // The pause menu can then cover the pilot feed without moving the ROV.
  function cache(canvas: HTMLCanvasElement) {
    if (rolling || still.dataset.ready) return
    still.width = canvas.width
    still.height = canvas.height
    still.getContext('2d')!.drawImage(canvas, 0, 0)
    still.dataset.ready = 'yes'
    title.inert = deploy.disabled = false
  }

  function update(dt: number, frame: (amount: number) => number) {
    const previous = elapsed
    if (rolling) elapsed += dt
    if (elapsed >= finish) {
      done()
      return
    }
    waterTime += dt
    if (previous < impact && elapsed >= impact) onImpact()
    return shotAt(elapsed, frame)
  }

  function shotAt(elapsed: number, frame: (amount: number) => number) {
    const age = elapsed - impact
    const approach = smooth(age, 3.1, 5.65)
    const aspect = frame(approach)
    const portrait = 1 - smooth(aspect, 0.85, 1.22)
    const pan = smooth(elapsed, 0, 1.2)
    const turn = smooth(age, -0.14, 3.76)
    const settle = smooth(age, 2.8, 5.8)
    const clock = waterTime
    const { x, z } = origin
    const height = surfaceAt(x, z, clock)
    const hanging = 0.94 + 0.023 * Math.sin(clock * 1.16)
    const fall = Math.max(0, age + 0.44)
    const depth =
      0.67 * (1 - Math.exp(-4.6 * Math.max(0, age))) + 5.33 * (1 - (1 - Math.max(0, age) / 5.8) ** 1.48)
    rig.position.set(
      x,
      age < 0
        ? T.MathUtils.lerp(hanging, height, (fall / 0.44) ** 2)
        : height * (1 - smooth(age, 0, 0.45)) - depth,
      z,
    )
    const sway = Math.sin(clock * 0.81)
    rig.orientation.setFromEuler(
      new T.Euler(
        (1 - settle) * (0.048 * sway - 0.19 * Math.exp(-Math.abs(age) * 1.8)),
        (1 - settle) * (0.096 * sway + 0.14 * turn),
        (1 - settle) *
          (0.043 * Math.sin(clock * 1.27) + 0.17 * Math.sin(age * 5) * Math.exp(-Math.abs(age) * 1.7)),
      ),
    )
    rig.thrusters.fill(0)
    for (let i = 2; i <= 5; i++) rig.thrusters[i] = 0.24 * smooth(age, 0.1, 0.62) * (1 - settle)
    attachment.copy(connector).applyQuaternion(rig.orientation).add(rig.position)
    for (let i = 0; i < rig.tether.length; i++) {
      const t = i / (rig.tether.length - 1)
      rig.tether[i].copy(attachment)
      rig.tether[i].y += (3 + depth) * t
      if (overhead) rig.tether[i].x -= 0.23 * Math.sin(t * Math.PI)
      else {
        rig.tether[i].x += t * t * (-1.1 - 2 * turn) + 0.055 * t * sway
        rig.tether[i].z += t * (0.16 + 2.7 * turn)
      }
    }
    spray(age, height, x, z)

    // Pass to starboard of the tether, look down into the housing, then
    // travel along its centreline for the last few centimetres.
    const angle = 0.7 + 0.09 * sway + 2.14 * turn
    // A portrait screen normally moves the tracking camera farther out.
    // Bring it in before the vehicle passes through a narrow roof opening.
    const framing = Math.max(1, 0.71 / aspect)
    const scale = overhead ? T.MathUtils.lerp(framing, 1, smooth(age, 0.1, 0.95)) : framing
    const radius = (0.76 + 0.62 * pan - 0.69 * turn) * scale
    const delay = smooth(age, -0.26, 0.24) * (1 - smooth(age, 0.24, 0.92))
    camera.position.set(
      x + Math.sin(angle) * radius,
      rig.position.y + 0.16 + pan * 0.21 - turn * 0.24 + delay * 0.83,
      z - Math.cos(angle) * radius,
    )
    camera.lookAt(x, rig.position.y + delay * 0.54, z)
    camera.translateX(-(1 - pan) * radius * aspect * 0.142 * (1 - portrait))
    camera.translateY(-(1 - pan) * radius * portrait * 0.16)
    // Sweep the section plane forward through the top rail as we enter.
    camera.near = .015 + .023 * smooth(age, 4.25, 4.58) * (1 - smooth(age, 4.58, 4.9))
    pilotPose(rig, .015, eye, port)
    const enter = smooth(age, 3.1, 4.96)
    const through = smooth(age, 4.62, 5.68)
    aim.set(0, 0, -0.144 * enter).applyQuaternion(rig.orientation).add(rig.position)
    camera.position.lerp(port, enter)
    const arc = Math.sin(enter * Math.PI)
    camera.position.x += 0.082 * arc * (1 - smooth(age, 4.2, 4.8))
    camera.position.y += 0.052 * arc
    camera.position.z += 0.066 * enter * (1 - through)
    if (enter > 0) {
      camera.lookAt(aim)
      camera.quaternion.slerp(rig.orientation, smooth(age, 4.4, 4.96))
    }
    camera.aspect = aspect
    camera.fov = T.MathUtils.lerp(44 + 15 * pan + portrait * 8, pilotFov, approach)
    camera.zoom = T.MathUtils.lerp(
      1,
      controls.profile.camera.cropFov && controls.profile.camera.width < 1440 ? 2028 / 1332 : 1,
      approach,
    )
    camera.updateProjectionMatrix()
    const onboard = through === 1
    const aperture = 0.017 * smooth(age, 4.25, 4.94) + .018 * through
    return { camera, eye: onboard ? eye : camera.position, onboard, time: clock, approach, aperture }
  }
  return {
    rig,
    start,
    endDive,
    updateHint,
    splashFrame: () => shotAt(impact + .44, () => innerWidth / innerHeight),
    update,
    cache,
    get diveTime() { return elapsed - finish },
    get needsCache() {
      return !still.dataset.ready
    },
    invalidate() {
      delete still.dataset.ready
    },
    failed() {
      hint.remove()
      document.getElementById('extras')!.remove()
      title.querySelector('#state')!.textContent = 'Could not load the model'
      deploy.textContent = 'Reload model'
      deploy.onclick = () => location.reload()
      title.inert = deploy.disabled = false
    },
    get active() {
      return !title.hidden
    },
  }
}
