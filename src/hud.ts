import '@fontsource-variable/geist'
import {
  ArrowUp, createElement, Flashlight, Keyboard, Pause, Pencil, Play, RotateCcw,
  SlidersHorizontal, SwitchCamera, X, type IconNode,
} from 'lucide'
import type { Simulation } from './physics'
import './hud.css'

// The logo and mode glyphs are from app/src/components/icons.
const logo = `<svg viewBox="0 0 1024 1024" fill="none" aria-hidden="true">
  <path d="M512 833.4L166.2 633.7V234.3L512 34.6L857.8 234.3V633.7ZM512 872L135.6 220H888.4Z" stroke="currentColor" stroke-width="60"/>
  <path d="M512 439.3L83.6 190H940.4ZM512 873.1L387.3 441.1L512 561L636.7 441.1ZM512 967.5L574.4 868L784 750.6L857.9 868L512 1024L166.2 868L240 750.6L449.6 868Z" fill="currentColor"/>
</svg>`
const stabilization = `<svg viewBox="24 24 24 24" fill="currentColor" aria-hidden="true">
  <path fill-rule="evenodd" d="M41.71 30.29a6 6 0 0 0-5.8 1.56l-5.57 5.56 4.25 4.25 5.56-5.57a6 6 0 0 0 1.56-5.8Zm-1.81 1.81a4 4 0 0 0-2.57 1.16l-4.16 4.15 1.42 1.42 4.15-4.16a4 4 0 0 0 1.16-2.57Z"/>
  <path d="M35 43V47H37V43ZM29 37H25V35H29ZM35 25V29H37V25ZM43 37H47V35H43Z"/>
</svg>`
const depthHold = `<svg viewBox="24 24 24 24" fill="currentColor" aria-hidden="true">
  <path d="M26 29Q29 29 31.5 27Q36 31 40.5 27Q43 29 46 29M27 45H46" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="23 2 2 2 2 2 2 2 2"/>
  <path d="M39 34H37V39.5H39L36 42.5L33 39.5H35V34H33L36 31Z"/>
</svg>`

const icon = (node: IconNode) => createElement(node, { 'aria-hidden': 'true' }).outerHTML
const button = (id: string, label: string, glyph: string, text = '') =>
  `<button id="${id}" type="button" title="${label}" aria-label="${label}">${glyph}${text ? `<span>${text}</span>` : ''}</button>`

// Same order and signs as the app's direction vector, including its two auxiliary channels.
const bindings = [
  ['KeyW', 'KeyS'], ['KeyD', 'KeyA'], ['ShiftLeft', 'Space'],
  ['KeyI', 'KeyK'], ['KeyL', 'KeyJ'], ['KeyE', 'KeyQ'],
  ['Digit1', 'Digit2'], ['Digit3', 'Digit4'],
]
const movementKeys = new Set(bindings.flat())
const shortcuts = [
  ['Forward / back', 'W S'], ['Left / right', 'A D'], ['Rise / dive', 'Space Shift'],
  ['Pitch up / down', 'I K'], ['Yaw left / right', 'J L'], ['Roll left / right', 'Q E'],
  ['Stabilization', 'U'], ['Depth hold', 'O'], ['Edit target depth', 'T'],
  ['Camera', 'C'], ['Lights', 'F'], ['Pause / resume', 'Esc'],
]

function compass() {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  // Repeat the ends of the scale so north passes through without a jump.
  return Array.from({ length: 109 }, (_, i) => {
    const degree = i * 5 - 90
    const bearing = (degree + 360) % 360
    const label = degree % 15 === 0 ? points[bearing / 45] ?? bearing : ''
    return `<i style="left:${degree * 4}px">${label}</i>`
  }).join('')
}

// Manafish's scientific attitude display. Pitch spans ±90° and roll rotates the wings.
function attitude() {
  const grid = [-90, -60, -30, -15, 0, 15, 30, 60, 90].map(deg =>
    `<path d="M-76 ${deg}h152" stroke="currentColor" opacity=".32"/>
    ${Math.abs(deg) === 15 ? '' : `<text x="-81" y="${deg + 4}" text-anchor="end">${deg}</text>
    <text x="81" y="${deg + 4}">${deg}</text>`}`).join('')
  const ticks = Array.from({ length: 8 }, (_, i) =>
    `<path d="M0 ${i % 4 === 2 ? -76 : -85}v10" transform="rotate(${i * 45})" stroke="currentColor" stroke-width="2"/>`).join('')
  return `<div id="attitude" class="surface">
    <svg viewBox="-110 -103 220 206" fill="currentColor" aria-label="Attitude">
      <circle r="90" fill="none" stroke="currentColor" opacity=".25"/>
      ${grid}${ticks}
      <g id="desired"><path d="M-50 0H50" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/><path d="M-4 -4L0 -8L4 -4Z"/></g>
      <g id="actual"><path d="M-50 0H-15M15 0H50" stroke="currentColor" stroke-width="3"/><circle r="4"/><path d="M-4 -4L0 -8L4 -4Z"/></g>
    </svg>
    <div><span>Pitch <b id="pitch"></b></span><span>Roll <b id="roll"></b></span></div>
  </div>`
}

function reading(id: string, name: string, unit: string, glyph = '') {
  return `<span class="reading"><span>${name}${glyph}</span><span><b id="${id}"></b> ${unit}</span></span>`
}

function sheet(id: string, title: string, content: string) {
  return `<dialog id="${id}" aria-labelledby="${id}-title">
    <header><strong id="${id}-title">${title}</strong>${button(id + '-close', 'Close', icon(X))}</header>
    ${content}</dialog>`
}

function layout() {
  return `
    <div id="brand">${logo}<span>Manafish <small>Simulator</small></span></div>
    <div id="compass"><div><div id="scale">${compass()}</div></div><b id="bearing"></b></div>
    <div class="surface" id="toolbar">
      ${button('view', 'Switch camera (C)', icon(SwitchCamera), 'Chase')}
      ${button('pause', 'Pause (Esc)', icon(Pause))}
      ${button('settings', 'Simulation settings', icon(SlidersHorizontal))}
      ${button('help', 'Controls (H)', icon(Keyboard), 'Controls')}
    </div>
    <div class="surface" id="modes">
      ${button('stabilize', 'Auto stabilization (U)', stabilization)}
      ${button('hold', 'Depth hold (O)', depthHold)}
      ${button('light', 'Lights (F)', icon(Flashlight))}
    </div>
    ${attitude()}
    <div id="telemetry" class="surface">
      <button id="edit" title="Edit target depth (T)" aria-label="Edit target depth (T)">${reading('target', 'Target', 'm', icon(Pencil))}</button>
      ${reading('depth', 'Depth', 'm')}
      ${reading('flow', '<span class="full">Current</span><span class="short">Flow</span>', 'm/s', icon(ArrowUp))}
      ${reading('speed', 'Speed', 'm/s')}
      ${reading('payout', 'Tether', 'm')}
      ${reading('load', 'Tension', 'N')}
    </div>
    <div id="effort" class="surface">${reading('work', 'Work', '%')}<i></i></div>
    <div id="touch">
      <div><div id="heave" class="pad" aria-label="Heave"><i></i></div><div id="move" class="pad" aria-label="Move"><i></i></div></div>
      <div><div id="bank" class="pad" aria-label="Roll"><i></i></div><div id="turn" class="pad" aria-label="Turn"><i></i></div></div>
    </div>
    ${button('resume', 'Resume simulation', icon(Play), 'Resume')}
    ${sheet('guide', 'Controls', `
      <dl>${shortcuts.map(([label, keys]) =>
        `<div><dt>${label}</dt><dd>${keys.split(' ').map(key => `<kbd>${key}</kbd>`).join('')}</dd></div>`
      ).join('')}</dl>
      <p><b>Chase camera</b> Drag to orbit, scroll to zoom and double-click to center.</p>
      <p><b>Gamepad</b> Move with the left stick and turn with the right. Use LT to dive, RT to rise and the bumpers to roll.</p>`)}
    ${sheet('options', 'Simulation', `
      <label for="current">Current strength <output id="nominal" for="current"></output></label>
      <input type="range" id="current" min="0" max="1" step="0.01">
      <p>Local flow varies with depth, position and time.</p>
      ${button('reset', 'Reset dive', icon(RotateCcw), 'Reset dive')}`)}
    ${sheet('editor', 'Depth hold', `
      <form><label for="meters">Target depth (m)</label>
        <input type="number" id="meters" min="0" step="0.1" required inputmode="decimal">
        <footer><button id="release" type="button">Release</button><button id="confirm">Hold at depth</button></footer>
      </form>`)}
  `
}

const get = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const clamp = (value: number) => Math.max(-1, Math.min(1, value))
const deadzone = (v: number) => Math.sign(v) * Math.max(0, (Math.abs(v) - 0.12) / 0.88)

function controls() {
  const keys = new Set<string>()
  const touch = Array<number>(8).fill(0)
  const pads: Array<() => void> = []

  function pad(id: string, horizontal: number | null, vertical: number | null) {
    const node = get('#' + id)
    const thumb = node.querySelector('i')!
    let pointer: number | undefined
    function set(x: number, y: number) {
      const length = Math.max(1, Math.hypot(x, y))
      if (horizontal !== null) touch[horizontal] = x / length
      if (vertical !== null) touch[vertical] = (vertical === 2 ? y : -y) / length
      thumb.style.left = `${50 + 32 * x / length}%`
      thumb.style.top = `${50 + 32 * y / length}%`
    }
    function move(event: PointerEvent) {
      if (pointer !== event.pointerId) return
      const rect = node.getBoundingClientRect()
      set(horizontal === null ? 0 : ((event.clientX - rect.left) / rect.width - 0.5) / 0.32,
          vertical === null ? 0 : ((event.clientY - rect.top) / rect.height - 0.5) / 0.32)
    }
    function release() {
      pointer = undefined
      set(0, 0)
    }
    pads.push(release)
    node.onpointerdown = e => {
      if (pointer !== undefined) return
      pointer = e.pointerId
      node.setPointerCapture(pointer)
      move(e)
    }
    node.onpointermove = move
    node.onlostpointercapture = e => { if (pointer === e.pointerId) release() }
  }
  pad('move', 1, 0)
  pad('turn', 4, 3)
  pad('heave', null, 2)
  pad('bank', 5, null)

  function clear() {
    keys.clear()
    pads.forEach(release => release())
  }
  window.addEventListener('blur', clear)
  window.addEventListener('keyup', event => keys.delete(event.code))

  function axes() {
    const values = bindings.map(([plus, minus], i) => +keys.has(plus) - +keys.has(minus) + touch[i])
    // Embedded contexts may deny the Gamepad API even when it exists.
    let pad: Gamepad | null | undefined
    try {
      pad = navigator.getGamepads?.().find(p => p?.mapping === 'standard')
    } catch {
      return values.map(clamp)
    }
    if (pad) {
      const [x, y, yaw, pitch] = pad.axes.map(deadzone)
      values[0] -= y
      values[1] += x
      values[2] += pad.buttons[6].value - pad.buttons[7].value
      values[3] -= pitch
      values[4] += yaw
      values[5] += pad.buttons[5].value - pad.buttons[4].value
    }
    return values.map(clamp)
  }
  return { axes, keys, clear }
}

export function createHud(sim: Simulation) {
  const root = get('#hud')
  root.innerHTML = layout()
  const input = controls()
  const editor = get<HTMLDialogElement>('#editor')
  const meters = get<HTMLInputElement>('#meters')
  const options = get<HTMLDialogElement>('#options')
  const guide = get<HTMLDialogElement>('#guide')
  const current = get<HTMLInputElement>('#current')
  const pause = get('#pause')
  const resume = get('#resume')
  const camera = get('#view span')
  const compass = get('#scale')
  const flowArrow = get<SVGElement>('#telemetry > .reading:has(#flow) svg')
  const actual = get('#actual')
  const desired = get('#desired')
  const work = get('#effort i')
  let paused = false

  function show(dialog: HTMLDialogElement) {
    input.clear()
    dialog.showModal()
  }
  for (const dialog of [options, editor, guide]) {
    get('#' + dialog.id + '-close').onclick = () => dialog.close()
    dialog.onclick = e => {
      if (e.target !== dialog) return
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
    }
  }

  function togglePause() {
    input.clear()
    paused = !paused
    pause.innerHTML = icon(paused ? Play : Pause)
    pause.title = paused ? 'Resume (Esc)' : 'Pause (Esc)'
    pause.setAttribute('aria-label', pause.title)
    resume.hidden = !paused
  }
  resume.hidden = true
  pause.onclick = resume.onclick = togglePause
  get('#help').onclick = () => show(guide)
  get('#view').onclick = () => {
    hud.pilot = !hud.pilot
    camera.textContent = hud.pilot ? 'Pilot' : 'Chase'
  }
  get('#settings').onclick = () => {
    current.value = String(sim.currentSpeed)
    show(options)
    setCurrent()
  }
  function setCurrent() {
    sim.currentSpeed = current.valueAsNumber
    get('#nominal').textContent = sim.currentSpeed.toFixed(2) + ' m/s'
  }
  current.oninput = setCurrent
  get('#reset').onclick = () => {
    sim.reset()
    hud.resetVersion++
    options.close()
    if (paused) togglePause()
  }
  get('#light').onclick = () => { hud.lights = !hud.lights }
  get('#stabilize').onclick = () => { sim.stabilized = !sim.stabilized }
  get('#hold').onclick = () => { sim.depthHold = !sim.depthHold }
  get('#edit').onclick = () => {
    meters.value = sim.desiredDepth.toFixed(1)
    get('#release').hidden = !sim.depthHold
    get('#confirm').textContent = sim.depthHold ? 'Done' : 'Hold at depth'
    show(editor)
    meters.focus()
    meters.select()
  }
  get('#release').onclick = () => {
    sim.depthHold = false
    editor.close()
  }
  get('#editor form').onsubmit = event => {
    event.preventDefault()
    sim.desiredDepth = meters.valueAsNumber
    sim.depthHold = true
    editor.close()
  }
  // A held target follows the editor live. Before engaging hold, edits are a draft.
  meters.oninput = () => {
    if (sim.depthHold && meters.validity.valid) sim.desiredDepth = meters.valueAsNumber
  }

  const shortcuts: Record<string, string> = {
    KeyC: 'view', KeyU: 'stabilize', KeyO: 'hold', KeyT: 'edit', KeyH: 'help',
    KeyF: 'light', Escape: 'pause',
  }
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (editor.open || guide.open || options.open) {
      // As in the app, these shortcuts apply anywhere in the depth editor.
      if (editor.open && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
        e.preventDefault()
        if (e.code === 'ArrowUp') meters.stepUp()
        else meters.stepDown()
        meters.dispatchEvent(new Event('input'))
      }
      if (!e.repeat && e.code === 'KeyH') guide.close()
      if (!e.repeat && e.code === 'KeyT') editor.close()
      return
    }
    if (shortcuts[e.code]) {
      e.preventDefault()
      if (!e.repeat) get('#' + shortcuts[e.code]).click()
    } else if (movementKeys.has(e.code)) {
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      e.preventDefault()
      if (!paused && !e.repeat) input.keys.add(e.code)
    }
  })
  // Blur before showModal captures the opener. Otherwise closing a dialog
  // after a mouse click restores button focus and Space reopens it.
  root.addEventListener('click', e => {
    if (e.detail && e.target instanceof Element) e.target.closest('button')?.blur()
  }, { capture: true })

  function readout(id: string, value: string) {
    const node = document.getElementById(id)!
    if (node.textContent !== value) node.textContent = value
  }

  function angle(value: number) {
    return (Math.abs(value) < 0.05 ? 0 : value).toFixed(1) + '°'
  }

  function update() {
    readout('depth', (-sim.position.y).toFixed(1))
    readout('target', sim.depthHold ? sim.desiredDepth.toFixed(1) : '—')
    readout('flow', sim.current.length().toFixed(2))
    readout('speed', sim.velocity.length().toFixed(2))
    readout('payout', sim.payout.toFixed(1))
    readout('load', sim.tension.toFixed(1))
    readout('work', sim.workPercent.toFixed(0))
    readout('pitch', angle(sim.pitch))
    readout('roll', angle(sim.roll))
    readout('bearing', String(Math.round(sim.heading) % 360).padStart(3, '0') + '°')
    compass.style.transform = `translateX(${-4 * sim.heading}px)`
    work.style.width = sim.workPercent + '%'
    const flowBearing = Math.atan2(sim.current.x, -sim.current.z) * 180 / Math.PI
    flowArrow.style.transform = `rotate(${flowBearing - sim.heading}deg)`
    flowArrow.style.visibility = sim.current.lengthSq() > 0 ? '' : 'hidden'
    const yawError = (sim.desiredHeading - sim.heading + 540) % 360 - 180
    desired.style.display = sim.stabilized ? '' : 'none'
    desired.setAttribute('transform', `translate(${yawError * 200 / 180} ${-sim.desiredPitch}) rotate(${sim.desiredRoll})`)
    actual.setAttribute('transform', `translate(0 ${-sim.pitch}) rotate(${sim.roll})`)
    get('#hold').setAttribute('aria-pressed', String(sim.depthHold))
    get('#stabilize').setAttribute('aria-pressed', String(sim.stabilized))
    get('#light').setAttribute('aria-pressed', String(hud.lights))
  }

  const hud = {
    pilot: false, lights: true, resetVersion: 0,
    get paused() { return paused || guide.open },
    axes: () => paused || guide.open || editor.open || options.open ? Array(8).fill(0) : input.axes(),
    update,
  }
  update()
  return hud
}
