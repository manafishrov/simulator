import '@fontsource-variable/geist'
import {
  ArrowUp, Circle, createElement, Flashlight, Keyboard, Layers, Pause, Square,
  BookOpen, Settings, SwitchCamera, Volume2, VolumeX, X, type IconNode,
} from 'lucide'
import { directionVector, movementKeys } from './input'
import type { Simulation } from './physics'
import { createInstruments, type MediaControls } from './overlay/instruments'
import './overlay/touch.css'
import './hud.css'

const icon = (node: IconNode) => createElement(node, { 'aria-hidden': 'true' }).outerHTML
const button = (id: string, label: string, glyph: string, text = '') =>
  `<button id="${id}" type="button" title="${label}" aria-label="${label}">${glyph}${text ? `<span>${text}</span>` : ''}</button>`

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
        ${button('pause', 'Pause (Esc)', icon(Pause))}
      </div>
      <div class="actions" id="scene-actions">
        ${button('record', 'Start recording (R)', icon(Circle), 'Record')}
        ${button('layers', 'View options', icon(Layers), 'View')}
      </div>
    </div>
    <nav id="extras">
      ${button('log', 'Achievements', icon(BookOpen), 'Achievements <output id="finds"></output>')}
      ${button('settings', 'Simulation settings', icon(Settings), 'Settings')}
      ${button('help', 'Controls (H)', icon(Keyboard), 'Controls')}
      ${button('music', 'Mute music (M)', icon(Volume2), 'Music')}
    </nav>
    ${sheet('journal', 'Achievements', `
      <div class="journal-body">
        <div><canvas width="640" height="800" aria-label="Seabed chart with launch points and logged discoveries"></canvas>
        <p>North up · 50 m grid<br>Amber marks launch points. Green marks discoveries. White marks your paused position.</p>
        <p>Relief from <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles</a> · NOAA ETOPO1</p></div>
        <div><strong>Survey log &nbsp; <output></output></strong>
        <p>Centre a find in the pilot camera within 7 m, or enter a natural landmark. Bearings are measured clockwise from north.</p>
        <ul></ul></div>
      </div>`)}
    ${sheet('layouts', 'View', `
      <fieldset id="preset"><legend>Overlay layout</legend>
        <label><input type="radio" name="layout" value="piloting" checked>Piloting</label>
        <label><input type="radio" name="layout" value="viewing">Viewing</label>
      </fieldset>
      <button type="button" id="instruments" aria-pressed="true">Hide instruments</button>`)}
    ${sheet('guide', 'Controls', `
      <dl>${shortcuts.map(([label, keys]) =>
        `<div><dt>${label}</dt><dd>${keys.split(' ').map(key => `<kbd>${key}</kbd>`).join('')}</dd></div>`
      ).join('')}</dl>
      <p><b>Kelp channel</b> Follow the seabed north to survey the wrecks. Centre one in the onboard camera from within 7 m to log it. Look for a break in the eastern reef.</p>
      <p><b>Chase camera</b> Drag to orbit, scroll to zoom and double-click to center.</p>
      <p><b>Gamepad</b> Select a controller in Settings. Move with the left stick and turn with the right. Use LT to dive, RT to rise and the bumpers to roll.</p>`)}
    ${sheet('options', 'Simulation', `
      <label for="graphics">Rendering</label>
      <select id="graphics"><option value="auto">Automatic</option><option value="speed">Performance</option><option value="full">Full resolution</option></select>
      <div class="options-row">${button('view', 'Switch camera (C)', icon(SwitchCamera), 'Pilot')}
        ${button('light', 'Lights (F)', icon(Flashlight), 'Lights')}</div>
      <label for="gamepad">Gamepad</label>
      <select id="gamepad"><option value="">Off</option></select>
      <label for="current">Current strength <output id="nominal" for="current"></output></label>
      <input type="range" id="current" min="0" max="1" step="0.01">
      <dl id="conditions">
        <div><dt>Local current ${icon(ArrowUp)}</dt><dd><span id="flow"></span> m/s</dd></div>
        <div><dt>Speed</dt><dd><span id="speed"></span> m/s</dd></div>
        <div><dt>Tether</dt><dd><span id="payout"></span> m</dd></div>
        <div><dt>Tension</dt><dd><span id="load"></span> N</dd></div>
      </dl>
      <p>RPM, power and temperatures are simulated estimates.</p>`)}
    ${sheet('editor', 'Depth hold', `
      <form>
        <div class="depth-input">
          <button id="less" type="button" aria-label="Decrease target depth">−</button>
          <input type="number" id="meters" aria-label="Desired depth (m)" min="0" step="any" required inputmode="decimal">
          <button id="more" type="button" aria-label="Increase target depth">+</button>
        </div>
        <footer><button id="release" type="button">Release</button><button id="confirm">Hold at depth</button></footer>
      </form>`)}
  `
}

const get = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const textEntry = (target: EventTarget | null) => target instanceof Element &&
  target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')

function gamepads() {
  try {
    return (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad =>
      !!p?.connected && p.mapping === 'standard')
  } catch {
    // Embedded contexts can deny the Gamepad API.
    return []
  }
}

function controls() {
  const selector = get<HTMLSelectElement>('#gamepad')
  function refreshGamepads() {
    const selected = selector.value
    selector.replaceChildren(new Option('Off', ''), ...gamepads().map(p => new Option(p.id, p.id)))
    selector.value = selected
    if (selector.selectedIndex < 0) selector.selectedIndex = 0
  }
  window.addEventListener('gamepadconnected', refreshGamepads)
  window.addEventListener('gamepaddisconnected', refreshGamepads)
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
      if (!rect.width || !rect.height) return release()
      set(horizontal === null ? 0 : ((event.clientX - rect.left) / rect.width - 0.5) / travel,
          vertical === null ? 0 : ((event.clientY - rect.top) / rect.height - 0.5) / travel)
    }
    function release() {
      if (pointer !== undefined && node.hasPointerCapture(pointer)) node.releasePointerCapture(pointer)
      pointer = undefined
      set(0, 0)
    }
    pads.push(release)
    node.onpointerdown = e => {
      if (pointer !== undefined) return
      e.preventDefault()
      pointer = e.pointerId
      node.setPointerCapture(pointer)
      move(e)
    }
    node.onpointermove = move
    function end(e: PointerEvent) {
      if (pointer === e.pointerId) release()
    }
    node.onpointerup = node.onpointercancel = node.onlostpointercapture = end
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

  document.addEventListener('focusin', event => { if (textEntry(event.target)) keys.clear() })
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear() })
  window.addEventListener('resize', () => pads.forEach(release => release()))

  function axes() {
    const pad = selector.value ? gamepads().find(p => p.id === selector.value) : undefined
    return directionVector(keys, touch, pad)
  }
  return { axes, keys, clear, refreshGamepads }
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
  const journal = get<HTMLDialogElement>('#journal')
  const current = get<HTMLInputElement>('#current')
  const pause = get('#pause')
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
  for (const dialog of [options, editor, guide, layouts, journal]) {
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
    hud.onPause(paused)
  }
  pause.onclick = togglePause
  get('#layers').onclick = () => show(layouts)
  get('#help').onclick = () => {
    if (!root.hasAttribute('data-menu') && !paused) togglePause()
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
    input.refreshGamepads()
    current.value = String(sim.currentSpeed)
    get('#view').hidden = !paused
    get('#conditions').hidden = !paused
    show(options)
    setCurrent()
    update()
  }
  function setCurrent() {
    sim.currentSpeed = current.valueAsNumber
    get('#nominal').textContent = sim.currentSpeed.toFixed(2) + ' m/s'
  }
  current.oninput = setCurrent
  get('#light').onclick = () => { hud.lights = !hud.lights; pressed('light', hud.lights) }
  get('#stabilize').onclick = () => { sim.stabilized = !sim.stabilized }
  get('#hold').onclick = () => { sim.depthHold = !sim.depthHold }
  let lastSent = 0
  let syncTimer = 0
  get('#edit').onclick = () => {
    meters.value = Math.max(0, sim.depthHold ? sim.desiredDepth : sim.depth).toFixed(1)
    lastSent = meters.valueAsNumber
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
  function draft() {
    return meters.validity.valid ? Number(meters.valueAsNumber.toFixed(1)) : NaN
  }
  function syncDepth() {
    window.clearTimeout(syncTimer)
    const depth = draft()
    if (Number.isFinite(depth) && depth !== lastSent) {
      sim.desiredDepth = depth
      lastSent = depth
    }
  }
  function changeDepth(increase: boolean) {
    const value = draft()
    const depth = Number.isFinite(value) ? value : sim.desiredDepth
    meters.value = Math.max(0, depth + (increase ? 0.1 : -0.1)).toFixed(1)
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
    if (!sim.depthHold) {
      // Even an unchanged draft must be sent before enabling hold.
      sim.desiredDepth = lastSent = draft()
      sim.depthHold = true
    }
    editor.close()
  }
  meters.oninput = () => {
    updateConfirm()
    window.clearTimeout(syncTimer)
    syncTimer = window.setTimeout(syncDepth, 75)
  }

  const repeats = new Map<string, number>()
  function stopRepeat(code: string) {
    window.clearTimeout(repeats.get(code))
    repeats.delete(code)
  }
  function stopRepeats() {
    for (const code of repeats.keys()) stopRepeat(code)
  }
  function adjust(code: string, delay: number) {
    changeDepth(code === 'ArrowUp')
    repeats.set(code, window.setTimeout(() => adjust(code, 40), delay))
  }
  window.addEventListener('keyup', e => stopRepeat(e.code))
  window.addEventListener('blur', stopRepeats)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopRepeats() })
  editor.onclose = () => {
    stopRepeats()
    syncDepth()
  }

  const shortcuts: Record<string, string> = {
    KeyC: 'view', KeyU: 'stabilize', KeyO: 'hold', KeyT: 'edit', KeyH: 'help',
    KeyF: 'light', KeyR: 'record', KeyM: 'music', KeyP: 'photo', Escape: 'pause',
  }
  window.addEventListener('keydown', e => {
    if (root.hasAttribute('data-menu')) return
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) {
      input.keys.clear()
      stopRepeats()
      return
    }
    if (editor.open || guide.open || options.open || layouts.open) {
      // As in the app, these shortcuts apply anywhere in the depth editor.
      if (editor.open && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
        e.preventDefault()
        if (!e.repeat && !repeats.has(e.code)) adjust(e.code, 200)
      }
      if (!e.repeat && e.code === 'KeyH') guide.close()
      if (!e.repeat && e.code === 'KeyT') editor.close()
      return
    }
    if (textEntry(e.target)) {
      input.keys.clear()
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
    lights: true, music: true,
    onPause: (_paused: boolean) => {},
    togglePause,
    get paused() { return paused },
    axes: () => paused || guide.open || editor.open || options.open || layouts.open ? Array(8).fill(0) : input.axes(),
    update,
  }
  update()
  return hud
}
