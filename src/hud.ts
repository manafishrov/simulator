import { Telemetry } from './telemetry'
import '@fontsource-variable/geist'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUp,
  Circle,
  createElement,
  Flashlight,
  Keyboard,
  Layers,
  MapPinned,
  LocateFixed,
  Plus,
  Minus,
  Pause,
  Search,
  Square,
  BookOpen,
  Settings,
  Volume2,
  VolumeX,
  X,
  type IconNode,
} from 'lucide'
import { actions, commands, connectedPads, directionVector, normalize, padValue, type Command } from './input'
import type { Simulation } from './physics'
import { createInstruments, type MediaControls } from './overlay/instruments'
import './overlay/touch.css'
import './hud.css'
import { storageKey, type Profile } from './profile'
import { createSetup, keyName } from './setup'

const icon = (node: IconNode) => createElement(node, { 'aria-hidden': 'true' }).outerHTML
const button = (id: string, label: string, glyph: string, text = '') =>
  `<button id="${id}" type="button" title="${label}" aria-label="${label}">${glyph}${text ? `<span>${text}</span>` : ''}</button>`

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
        <aside id="pilot-clue" hidden aria-label="Dive hint">
          <i aria-hidden="true"></i>
          <div><strong></strong><p></p></div>
        </aside>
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
      ${button('map', 'Dive map', icon(MapPinned), 'Dive map')}
      ${button('log', 'Dive log', icon(BookOpen), 'Dive log <output id="finds"></output>')}
      ${button('settings', 'Simulation settings', icon(Settings), 'Settings')}
      ${button('help', 'Controls (H)', icon(Keyboard), 'Controls')}
      ${button('music', 'Mute music (M)', icon(Volume2), 'Music')}
    </nav>
    ${sheet(
      'chart',
      'Dive map',
      `
      <div class="chart-controls">
        <button id="route">This dive</button><button id="all-finds">All finds</button>
        <span></span>
        ${button('locate', 'Centre on ROV', icon(LocateFixed))}
        ${button('zoom-out', 'Zoom out', icon(Minus))}
        ${button('zoom-in', 'Zoom in', icon(Plus))}
      </div>
      <div class="chart-plot">
        <canvas aria-label="North-up chart of your current dive and logged discoveries"></canvas>
        <div class="chart-empty">Your route will appear here when you dive.</div>
      </div>
      <div class="chart-key"><span>ROV track</span><span id="line-key" hidden>Tether</span><span>Site</span><span>Sighting</span></div>
      <div class="chart-info">
        <select aria-label="Select a discovery"></select>
        <output></output>
        <button type="button" id="chart-revisit" class="revisit" hidden>${icon(ArrowDownToLine)}New dive here</button>
      </div>`,
    )}
    ${sheet(
      'journal',
      'Dive log',
      `
      <div class="journal-counts">
        <strong>Total <output id="journal-total"></output></strong>
        <strong>Wildlife <output id="journal-wildlife"></output></strong>
      </div>
      <p>Follow debris and mooring lines to wrecks and hidden chambers. Frame an animal up close to earn an achievement for the first sighting of its species.</p>
      <ul></ul>`,
    )}
    ${sheet(
      'layouts',
      'View',
      `
      <fieldset id="preset"></fieldset>
      <button type="button" id="instruments" aria-pressed="true">Hide instruments</button>`,
    )}
    <dialog id="options" class="settings-shell" aria-label="Settings">
      <aside class="settings-nav">
        <button class="settings-back" aria-label="Back" id="options-close">${icon(ArrowLeft)}<span>Back</span></button>
        <div class="settings-nav-title">Settings</div>
        <button class="settings-search-button" aria-label="Search settings">${icon(Search)}</button>
        <div class="settings-search"><input type="search" placeholder="Search settings" aria-label="Search settings"></div>
        <nav class="settings-index" aria-label="Settings sections"></nav>
      </aside>
      <main class="settings-main"><div class="setup-body"><div class="settings-page">
      <h1 tabindex="-1"></h1><p id="page-description"></p><div id="control-tabs"></div>
      <section id="simulation">
      <label for="weather">Dive conditions</label>
      <select id="weather"><option value="daylight">Daylight</option><option value="calm">Calm morning</option><option value="sunset">Sunset</option><option value="squall">Passing squall</option><option value="night">Moonlight</option></select>
      <label for="sound">Underwater sounds</label>
      <select id="sound"><option value="on">On</option><option value="off">Off</option></select>
      <label for="graphics">Rendering</label>
      <select id="graphics"><option value="auto">Automatic</option><option value="speed">Performance</option><option value="full">Full resolution</option></select>
      <div class="options-row">${button('light', 'Lights (F)', icon(Flashlight), 'Lights')}</div>
      <label for="current">Current strength <output id="nominal" for="current"></output></label>
      <input type="range" id="current" min="0" max="1" step="0.01">
      <dl id="conditions">
        <div><dt>Local current ${icon(ArrowUp)}</dt><dd><span id="flow"></span> m/s</dd></div>
        <div><dt>Speed</dt><dd><span id="speed"></span> m/s</dd></div>
        <div><dt>Tether</dt><dd><span id="payout"></span> m</dd></div>
        <div><dt>Tension</dt><dd><span id="load"></span> N</dd></div>
      </dl>
      <p id="line-route" hidden></p>
      <p>RPM, power and temperatures are simulated estimates.</p>
      <p>Lights <kbd>F</kbd> Music <kbd>M</kbd> Controls <kbd>H</kbd> Pause <kbd>Esc</kbd></p>
      <p>Relief from <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles</a> · NOAA ETOPO1</p>
      </section><section id="configuration"></section></div></div>
      <small id="save-status" role="status"></small></main></dialog>
    ${sheet(
      'editor',
      'Depth hold',
      `
      <form>
        <div class="depth-input">
          <button id="less" type="button" aria-label="Decrease target depth">−</button>
          <input type="number" id="meters" aria-label="Desired depth (m)" min="0" step="any" required inputmode="decimal">
          <button id="more" type="button" aria-label="Increase target depth">+</button>
        </div>
        <footer><button id="release" type="button">Release</button><button id="confirm">Hold at depth</button></footer>
      </form>`,
    )}
  `
}

const get = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const textEntry = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest(
    'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]',
  )

function controls(profile: Profile) {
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
      set(
        horizontal === null ? 0 : ((event.clientX - rect.left) / rect.width - 0.5) / travel,
        vertical === null ? 0 : ((event.clientY - rect.top) / rect.height - 0.5) / travel,
      )
    }
    function release() {
      if (pointer !== undefined && node.hasPointerCapture(pointer)) node.releasePointerCapture(pointer)
      pointer = undefined
      set(0, 0)
    }
    pads.push(release)
    node.onpointerdown = (e) => {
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
    pads.forEach((release) => release())
  }
  window.addEventListener('blur', clear)
  window.addEventListener('keyup', (event) => keys.delete(event.code))

  document.addEventListener('focusin', (event) => {
    if (textEntry(event.target)) keys.clear()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear()
  })
  window.addEventListener('resize', () => pads.forEach((release) => release()))

  return { keys, clear, axes: (pad?: Gamepad) => directionVector(keys, touch, pad, profile) }
}

export function createHud(sim: Simulation, media: MediaControls, profile: Profile) {
  const root = get('#hud')
  root.innerHTML = layout()
  const telemetry = new Telemetry()
  telemetry.update(sim, profile)
  const instruments = createInstruments(root, sim, media, profile, save, telemetry)
  const input = controls(profile)
  const editor = get<HTMLDialogElement>('#editor')
  const meters = get<HTMLInputElement>('#meters')
  const options = get<HTMLDialogElement>('#options')
  const layouts = get<HTMLDialogElement>('#layouts')
  const journal = get<HTMLDialogElement>('#journal')
  const current = get<HTMLInputElement>('#current')
  const pause = get('#pause')
  const flowArrow = get<SVGElement>('#conditions svg')
  const music = get('#music')
  const record = get('#record')
  let wasRecording = false
  let paused = false
  const setup = createSetup(options, profile, save, telemetry)
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile))
      get('#save-status').textContent = 'Saved on this device'
    } catch {
      get('#save-status').textContent = 'Storage unavailable · Changes last for this session'
    }
    apply()
  }
  const bindings = {
    autoStabilization: 'stabilize',
    depthHold: 'hold',
    desiredDepthEntry: 'edit',
    record: 'record',
    takePhoto: 'photo',
  } as const
  function refreshTouch() {
    const t = profile.touchControls
    const connected =
      profile.selectedGamepadId && connectedPads().some((p) => p.id === profile.selectedGamepadId)
    root.toggleAttribute('data-touch', t.enabled && !(t.hideWithGamepad && connected))
    root.toggleAttribute('data-swap', t.swapSides)
    root.style.setProperty('--touch-scale', String({ small: 0.8, medium: 1, large: 1.2 }[t.size]))
    instruments.refresh()
  }
  const systemTheme = matchMedia('(prefers-color-scheme: dark)')
  function theme() {
    const { mode, theme } = profile.appearance
    root.dataset.mode = mode === 'system' ? (systemTheme.matches ? 'dark' : 'light') : mode
    root.dataset.theme = theme
  }
  systemTheme.onchange = theme
  function apply() {
    theme()
    sim.controller.configure(profile)
    telemetry.update(sim, profile)
    refreshTouch()
    for (const [command, id] of Object.entries(bindings)) {
      const node = get('#' + id)
      const key = profile.keyboard[command as Command]?.key
      const label =
        id === 'record'
          ? wasRecording
            ? 'Stop recording'
            : 'Start recording'
          : (node.getAttribute('aria-label') ?? 'Object detection')
      node.title = label + (key ? ' (' + keyName(key) + ')' : '')
    }
  }
  for (const event of ['gamepadconnected', 'gamepaddisconnected'])
    window.addEventListener(event, refreshTouch)
  apply()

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
  for (const dialog of [options, editor, layouts, journal, get<HTMLDialogElement>('#chart')]) {
    get('#' + dialog.id + '-close').onclick = () => dialog.close()
    dialog.onclick = (e) => {
      if (e.target !== dialog) return
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dialog.close()
    }
  }

  function stopPilot() {
    input.clear()
    stopRepeats()
    editor.close()
    layouts.close()
  }
  function togglePause() {
    stopPilot()
    paused = !paused
    hud.onPause(paused)
  }
  pause.onclick = togglePause
  get('#layers').onclick = () => show(layouts)
  get('#help').onclick = () => {
    if (!root.hasAttribute('data-menu') && !paused) togglePause()
    openSettings(true)
  }
  function feedback() {
    activePad()
      ?.vibrationActuator?.playEffect?.('dual-rumble', {
        duration: 60,
        weakMagnitude: 0.2,
        strongMagnitude: 0.9,
      })
      .catch(() => {})
  }
  record.onclick = () => {
    feedback()
    media.toggleRecording()
  }
  get('#photo').onclick = () => {
    feedback()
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
  get('#settings').onclick = () => openSettings(false)
  function openSettings(controls: boolean) {
    setup.open(controls ? 'Controls' : 'General')
    current.value = String(sim.currentSpeed)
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
  get('#light').onclick = () => {
    hud.lights = !hud.lights
    pressed('light', hud.lights)
  }
  get('#stabilize').onclick = () => {
    feedback()
    sim.stabilized = !sim.stabilized
  }
  get('#hold').onclick = () => {
    feedback()
    sim.depthHold = !sim.depthHold
  }
  let lastSent = 0
  let syncTimer = 0
  get('#edit').onclick = () => {
    feedback()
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
  get('#editor form').onsubmit = (event) => {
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

  const held = new Set<Command>()
  const repeats = new Map<Command, number>()
  function stopRepeats() {
    for (const timer of repeats.values()) window.clearTimeout(timer)
    repeats.clear()
    held.clear()
  }
  function adjust(command: Command, delay: number) {
    if (!editor.open) return
    changeDepth(command === 'desiredDepthIncrease')
    repeats.set(
      command,
      window.setTimeout(() => adjust(command, 40), delay),
    )
  }
  function poll(pad?: Gamepad) {
    const gamepad = pad && profile.gamepad[pad.id]
    for (const action of commands) {
      const key = profile.keyboard[action]
      const down =
        (key && normalize(+input.keys.has(key.key), key) > 0.5) ||
        (gamepad && padValue(gamepad[action], pad) > 0.5)
      if (!down) {
        held.delete(action)
        if (repeats.has(action)) {
          window.clearTimeout(repeats.get(action))
          repeats.delete(action)
        }
        continue
      }
      if (held.has(action)) continue
      held.add(action)
      if (action === 'desiredDepthIncrease' || action === 'desiredDepthDecrease') {
        if (editor.open) adjust(action, 200)
      } else if (action === 'desiredDepthEntry' && editor.open) editor.close()
      else if (!editor.open && action === 'objectDetection') {
        feedback()
        profile.detection.enabled = !profile.detection.enabled
        save()
      } else if (!editor.open && action !== 'objectDetection') get('#' + bindings[action]).click()
    }
  }
  function activePad() {
    return profile.selectedGamepadId
      ? connectedPads().find((p) => p.id === profile.selectedGamepadId)
      : undefined
  }
  window.addEventListener('keyup', () => {
    if (!root.hasAttribute('data-menu') && !layouts.open) poll(activePad())
  })
  window.addEventListener('blur', stopRepeats)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopRepeats()
  })
  editor.onclose = () => {
    for (const timer of repeats.values()) window.clearTimeout(timer)
    repeats.clear()
    syncDepth()
  }
  const shortcuts: Record<string, string> = {
    KeyH: 'help',
    KeyF: 'light',
    KeyM: 'music',
    Escape: 'pause',
  }
  window.addEventListener('keydown', (e) => {
    if (root.hasAttribute('data-menu') || layouts.open || options.open) return
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) {
      input.keys.clear()
      stopRepeats()
      return
    }
    if (editor.open) {
      if (!commands.some((a) => a.startsWith('desiredDepth') && profile.keyboard[a]?.key === e.code)) return
    } else if (textEntry(e.target)) return
    if (actions.some((a) => profile.keyboard[a]?.key === e.code)) {
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
        return
      e.preventDefault()
      if (!e.repeat) {
        input.keys.add(e.code)
        poll(activePad())
      }
    } else if (!editor.open && shortcuts[e.code]) {
      e.preventDefault()
      if (!e.repeat) get('#' + shortcuts[e.code]).click()
    }
  })
  // Blur before showModal captures the opener. Otherwise closing a dialog
  // after a mouse click restores button focus and Space reopens it.
  root.addEventListener(
    'click',
    (e) => {
      if (e.detail && e.target instanceof Element) e.target.closest('button')?.blur()
    },
    { capture: true },
  )

  function readout(id: string, value: string) {
    const node = document.getElementById(id)!
    if (node.textContent !== value) node.textContent = value
  }

  function update() {
    instruments.update()
    if (options.open) {
      readout('flow', sim.current.length().toFixed(2))
      readout('speed', sim.velocity.length().toFixed(2))
      readout('payout', sim.payout.toFixed(1))
      const route = get('#line-route')
      route.hidden = sim.routedLine < .1
      if (!route.hidden) route.textContent = sim.routedLine.toFixed(1) + ' m of line under cover. Retrace your approach to clear the tether.'
      readout('load', sim.tension.toFixed(1))
      const bearing = (Math.atan2(sim.current.x, -sim.current.z) * 180) / Math.PI
      flowArrow.style.transform = `rotate(${bearing - sim.heading}deg)`
      flowArrow.style.visibility = sim.current.lengthSq() > 0 ? '' : 'hidden'
    }
    if (media.recording() !== wasRecording) {
      wasRecording = media.recording()
      const key = profile.keyboard.record?.key
      setButton(
        record,
        (wasRecording ? 'Stop recording' : 'Start recording') + (key ? ' (' + keyName(key) + ')' : ''),
        wasRecording ? Square : Circle,
      )
      pressed('record', wasRecording)
    }
    pressed('hold', sim.depthHold)
    pressed('stabilize', sim.stabilized)
    pressed('light', hud.lights)
  }

  const hud = {
    lights: true,
    music: true,
    onPause: (_paused: boolean) => {},
    togglePause,
    disablePilot() {
      root.setAttribute('data-menu', '')
      stopPilot()
    },
    telemetry,
    finishRecording() {
      if (media.recording()) media.toggleRecording()
    },
    get paused() {
      return paused
    },
    profile,
    axes() {
      if (paused || options.open || layouts.open || document.hidden) return []
      const pad = activePad()
      poll(pad)
      return editor.open ? [] : input.axes(pad)
    },
    update,
  }
  update()
  return hud
}
