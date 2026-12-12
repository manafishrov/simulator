import '@fontsource-variable/geist'
import {
  ArrowUp, Circle, createElement, Flashlight, Keyboard, Layers, Pause, Play, RotateCcw, Square,
  Settings, SwitchCamera, Volume2, VolumeX, X, type IconNode,
} from 'lucide'
import type { Simulation } from './physics'
import { createInstruments, type MediaControls } from './overlay/instruments'
import './overlay/touch.css'
import './hud.css'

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
  ['Take photo', 'P'], ['Start / stop recording', 'R'], ['Switch camera', 'C'],
  ['Lights', 'F'], ['Music', 'M'], ['Pause / resume', 'Esc'],
]

function sheet(id: string, title: string, content: string) {
  return `<dialog id="${id}" aria-labelledby="${id}-title">
    <header><strong id="${id}-title">${title}</strong>${button(id + '-close', 'Close', icon(X))}</header>
    ${content}</dialog>`
}

function cluster(side: 'move' | 'turn') {
  const move = side === 'move'
  return `<div class="touch-cluster touch-cluster--${side}">
    <div class="touch-item">
      <span class="touch-axis-label">${move ? 'Heave' : 'Roll'}</span>
      <div id="${move ? 'heave' : 'bank'}" role="group" aria-label="${move ? 'Heave' : 'Roll'}"
        class="touch-pad ${move ? 'touch-heave' : 'touch-roll'}"><i class="touch-knob"></i></div>
    </div>
    <div class="touch-item">
      <span class="touch-axis-label touch-stick-label">${move ? 'Move' : 'Turn'}</span>
      <div id="${side}" class="touch-stick touch-pad" role="group" aria-label="${move ? 'Surge and sway' : 'Yaw and pitch'}">
        <span class="touch-crosshair"></span><i class="touch-knob"></i>
      </div>
    </div>
  </div>`
}

function layout() {
  return `
    <div class="cockpit-scene">
      <div class="camera-instruments instrument-material" data-camera-frame>
        <div class="overlay-grid" data-overlay-grid style="--overlay-columns:64;--overlay-rows:48"></div>
      </div>
    </div>
    <div class="touch-controls">${cluster('move')}${cluster('turn')}</div>
    <div id="toolbar">
      <div class="actions" id="tools">
        ${button('settings', 'Simulation settings', icon(Settings))}
        ${button('pause', 'Pause (Esc)', icon(Pause))}
      </div>
      <div class="actions" id="scene-actions">
        ${button('record', 'Start recording (R)', icon(Circle), 'Record')}
        ${button('layers', 'View options', icon(Layers), 'View')}
      </div>
      <div class="actions" id="extras">
        ${button('music', 'Mute music (M)', icon(Volume2), 'Music')}
        ${button('help', 'Controls (H)', icon(Keyboard), 'Controls')}
      </div>
    </div>
    ${sheet('layouts', 'View', `
      <fieldset id="preset"><legend>Overlay layout</legend>
        <label><input type="radio" name="layout" value="piloting" checked>Piloting</label>
        <label><input type="radio" name="layout" value="viewing">Viewing</label>
      </fieldset>
      <button type="button" id="instruments" aria-pressed="true">Hide instruments</button>`)}
    ${button('resume', 'Resume simulation', icon(Play), 'Resume')}
    ${sheet('guide', 'Controls', `
      <dl>${shortcuts.map(([label, keys]) =>
        `<div><dt>${label}</dt><dd>${keys.split(' ').map(key => `<kbd>${key}</kbd>`).join('')}</dd></div>`
      ).join('')}</dl>
      <p><b>Chase camera</b> Drag to orbit, scroll to zoom and double-click to center.</p>
      <p><b>Gamepad</b> Move with the left stick and turn with the right. Use LT to dive, RT to rise and the bumpers to roll.</p>`)}
    ${sheet('options', 'Simulation', `
      <div id="touch-extras"></div>
      <div class="options-row">${button('view', 'Switch camera (C)', icon(SwitchCamera), 'Pilot')}
        ${button('light', 'Lights (F)', icon(Flashlight), 'Lights')}</div>
      <label for="current">Current strength <output id="nominal" for="current"></output></label>
      <input type="range" id="current" min="0" max="1" step="0.01">
      <dl id="conditions">
        <div><dt>Local current ${icon(ArrowUp)}</dt><dd><span id="flow"></span> m/s</dd></div>
        <div><dt>Speed</dt><dd><span id="speed"></span> m/s</dd></div>
        <div><dt>Tether</dt><dd><span id="payout"></span> m</dd></div>
        <div><dt>Tension</dt><dd><span id="load"></span> N</dd></div>
      </dl>
      <p>RPM, power and temperatures are simulated estimates.</p>
      ${button('reset', 'Reset dive', icon(RotateCcw), 'Reset dive')}`)}
    ${sheet('editor', 'Depth hold', `
      <form>
        <div class="depth-input">
          <button id="less" type="button" aria-label="Decrease target depth">−</button>
          <input type="number" id="meters" aria-label="Desired depth (m)" min="0" step="0.1" required inputmode="decimal">
          <button id="more" type="button" aria-label="Increase target depth">+</button>
        </div>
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
    const stick = horizontal !== null && vertical !== null
    const travel = stick ? 0.3 : 0.35
    let pointer: number | undefined
    function set(x: number, y: number) {
      const length = Math.max(1, Math.hypot(x, y))
      if (horizontal !== null) touch[horizontal] = x / length
      if (vertical !== null) touch[vertical] = (vertical === 2 ? y : -y) / length
      node.dataset.active = String(x !== 0 || y !== 0)
      const range = stick ? '30%' : 'calc(50% - 18px)'
      thumb.style.left = `calc(50% + ${x / length} * ${range})`
      thumb.style.top = `calc(50% + ${y / length} * ${range})`
    }
    function move(event: PointerEvent) {
      if (pointer !== event.pointerId) return
      const rect = node.getBoundingClientRect()
      set(horizontal === null ? 0 : ((event.clientX - rect.left) / rect.width - 0.5) / travel,
          vertical === null ? 0 : ((event.clientY - rect.top) / rect.height - 0.5) / travel)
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

export function createHud(sim: Simulation, media: MediaControls) {
  const root = get('#hud')
  root.innerHTML = layout()
  const instruments = createInstruments(root, sim, media)
  const input = controls()
  const editor = get<HTMLDialogElement>('#editor')
  const meters = get<HTMLInputElement>('#meters')
  const options = get<HTMLDialogElement>('#options')
  const guide = get<HTMLDialogElement>('#guide')
  const layouts = get<HTMLDialogElement>('#layouts')
  const touch = matchMedia('(pointer: coarse)')
  function arrangeTools() {
    get(touch.matches ? '#touch-extras' : '#toolbar').append(get('#extras'))
  }
  arrangeTools()
  touch.addEventListener('change', arrangeTools)
  const current = get<HTMLInputElement>('#current')
  const pause = get('#pause')
  const resume = get('#resume')
  const camera = get('#view span')
  const flowArrow = get<SVGElement>('#conditions svg')
  const music = get('#music')
  const record = get('#record')
  let wasRecording = false
  let paused = false
  let pilot = true

  function setButton(node: HTMLElement, label: string, glyph: IconNode) {
    node.title = label
    node.setAttribute('aria-label', label)
    node.innerHTML = icon(glyph)
    if (node === music || node === record) {
      const caption = document.createElement('span')
      caption.textContent = node === music ? 'Music' : wasRecording ? 'Stop' : 'Record'
      node.append(caption)
    }
  }
  function pressed(id: string, value: boolean) {
    const node = get('#' + id)
    if (node.getAttribute('aria-pressed') !== String(value)) {
      node.setAttribute('aria-pressed', String(value))
      node.toggleAttribute('data-pressed', value)
    }
  }

  function show(dialog: HTMLDialogElement) {
    input.clear()
    dialog.showModal()
  }
  for (const dialog of [options, editor, guide, layouts]) {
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
    setButton(pause, paused ? 'Resume (Esc)' : 'Pause (Esc)', paused ? Play : Pause)
    resume.hidden = !paused
  }
  resume.hidden = true
  pause.onclick = resume.onclick = togglePause
  get('#layers').onclick = () => show(layouts)
  get('#help').onclick = () => {
    options.close()
    show(guide)
  }
  record.onclick = () => media.toggleRecording()
  get('#photo').onclick = () => {
    media.photo()
    pressed('photo', true)
    setTimeout(() => pressed('photo', false), 180)
  }
  music.onclick = () => {
    hud.music = !hud.music
    setButton(music, hud.music ? 'Mute music (M)' : 'Play music (M)', hud.music ? Volume2 : VolumeX)
    music.setAttribute('aria-pressed', String(hud.music))
  }
  music.setAttribute('aria-pressed', 'true')
  get('#view').onclick = () => { hud.pilot = !hud.pilot }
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
    hud.pilot = true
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
    updateConfirm()
    show(editor)
    const anchor = get('#edit').getBoundingClientRect()
    const left = anchor.width ? anchor.right - editor.offsetWidth : (innerWidth - editor.offsetWidth) / 2
    const top = anchor.height ? anchor.top - editor.offsetHeight - 8 : (innerHeight - editor.offsetHeight) / 2
    editor.style.left = Math.max(12, Math.min(left, innerWidth - editor.offsetWidth - 12)) + 'px'
    editor.style.top = Math.max(12, top) + 'px'
    meters.focus()
    meters.select()
  }
  function updateConfirm() {
    get('#confirm').textContent = sim.depthHold ? 'Done' : `Hold at ${meters.value || '0'} m`
  }
  function changeDepth(increase: boolean) {
    if (increase) meters.stepUp()
    else meters.stepDown()
    meters.dispatchEvent(new Event('input'))
  }
  get('#less').onclick = () => changeDepth(false)
  get('#more').onclick = () => changeDepth(true)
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
    updateConfirm()
    if (sim.depthHold && meters.validity.valid) sim.desiredDepth = meters.valueAsNumber
  }

  const shortcuts: Record<string, string> = {
    KeyC: 'view', KeyU: 'stabilize', KeyO: 'hold', KeyT: 'edit', KeyH: 'help',
    KeyF: 'light', KeyR: 'record', KeyM: 'music', KeyP: 'photo', Escape: 'pause',
  }
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (editor.open || guide.open || options.open || layouts.open) {
      // As in the app, these shortcuts apply anywhere in the depth editor.
      if (editor.open && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
        e.preventDefault()
        changeDepth(e.code === 'ArrowUp')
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

  function update() {
    instruments()
    if (options.open) {
      readout('flow', sim.current.length().toFixed(2))
      readout('speed', sim.velocity.length().toFixed(2))
      readout('payout', sim.payout.toFixed(1))
      readout('load', sim.tension.toFixed(1))
      const bearing = Math.atan2(sim.current.x, -sim.current.z) * 180 / Math.PI
      flowArrow.style.transform = `rotate(${bearing - sim.heading}deg)`
      flowArrow.style.visibility = sim.current.lengthSq() > 0 ? '' : 'hidden'
    }
    if (media.recording() !== wasRecording) {
      wasRecording = media.recording()
      setButton(record, wasRecording ? 'Stop recording (R)' : 'Start recording (R)', wasRecording ? Square : Circle)
      pressed('record', wasRecording)
    }
    pressed('hold', sim.depthHold)
    pressed('stabilize', sim.stabilized)
    pressed('light', hud.lights)
  }

  const hud = {
    get pilot() { return pilot },
    set pilot(value: boolean) {
      pilot = value
      camera.textContent = value ? 'Pilot' : 'Chase'
    },
    lights: true, music: true, resetVersion: 0,
    get paused() { return paused || guide.open },
    axes: () => paused || guide.open || editor.open || options.open || layouts.open ? Array(8).fill(0) : input.axes(),
    update,
  }
  update()
  return hud
}
