import type { Simulation } from '../physics'
import { AutoStabilization, DepthHold, battery_0_bar, battery_2_bar, battery_5_bar,
  battery_full, bolt, edit_outline, photo_camera } from './icons'
import { isToggle, piloting, viewing, type OverlayLayout } from './layout'
import { presentWidgets } from './presentation'
import './instruments.css'

export type MediaControls = {
  photo: () => void
  toggleRecording: () => void
  recording: () => boolean
  elapsed: () => number
}

// The app's scientific indicator draws a 14-cell, 164 px square. Use a 100-unit
// viewBox so the ratios from scientificAttitudeIndicator/constants.ts translate
// directly to SVG coordinates, with the same pixel offsets on the yaw labels.
function scientificAttitude() {
  const lines = [-90,-60,-30,-15,0,15,30,60,90].map(deg => `
    <g transform="translate(0 ${deg / 2})">
      <path d="M10 50H90" stroke="currentColor" stroke-width=".5" stroke-opacity=".5"/>
      <text x="7.5" y="52.5" font-size="5" text-anchor="end">${deg}°</text>
      <text x="92.5" y="52.5" font-size="5">${deg}°</text>
    </g>`).join('')
  const labels = [90,-45,0,45,-90,-45,0,45,90]
  const ticks = labels.map((label, i) => {
    const angle = (i - 4) * 45
    const offset = (Math.abs(angle) === 180 ? 2 : angle === 0 ? -2 : 1) / 1.64
    return `<g transform="rotate(${angle} 50 50)">
      <path d="M50 7.5V12.5" stroke="currentColor"/>
      <text x="50" y="17" font-size="6" text-anchor="middle" alignment-baseline="middle"
        transform="rotate(${-angle} 50 17) translate(0 ${offset})">${label}°</text>
    </g>`
  }).join('')
  return `<div class="overlay-surface" id="attitude">
    <svg viewBox="-5 -5 110 110" fill="currentColor" aria-label="Attitude">
      <circle cx="50" cy="50" r="45" stroke="currentColor" stroke-opacity=".15" fill="none"/>
      ${lines}${ticks}
      <g id="desired" color="var(--instrument-warning)">
        <path d="M25 50H75" stroke="currentColor" stroke-dasharray="2 2"/>
        <path d="M48 48L50 46L52 48" fill="currentColor"/>
      </g>
      <g id="actual" color="var(--instrument-active)">
        <path d="M25 50H42.5M57.5 50H75" stroke="currentColor"/>
        <circle cx="50" cy="50" r="2" fill="currentColor"/>
        <path d="M48 48L50 46L52 48" fill="currentColor"/>
      </g>
      <g font-size="6">
        <text id="yaw" x="10" y="15"></text>
        <text id="pitch" x="10" y="90"></text>
        <text id="roll" x="60" y="90"></text>
      </g>
    </svg>
  </div>`
}

function measurement(id: string, label: string, unit: string) {
  const value = `<span class="measurement overlay-reading" data-state="ready">
    <span class="measurement-label">${label}</span>
    <span class="measurement-quantity"><span class="measurement-value" id="${id}"></span>
      <span class="measurement-unit">${unit}</span></span></span>`
  return `<div class="overlay-surface overlay-readings">${id === 'target'
    ? `<div class="overlay-reading-action"><button id="edit" aria-label="Desired depth (m)" title="Desired depth (T)">${value}</button></div>`
    : value}</div>`
}

function toggle(id: string, label: string, key: string, icon: string) {
  return `<div class="overlay-surface overlay-controls">
      <button id="${id}" aria-label="${label}" title="${label} (${key})" class="overlay-control">
        <span class="overlay-control-icon">${icon}</span>
      </button>
    </div>`
}

function widgets() {
  const content: Record<string, string> = {
    connectionStatus: `<div class="overlay-surface overlay-reading overlay-connection" title="Local simulation">
      <span class="overlay-lamp" data-lit></span><span class="overlay-value">0 ms</span></div>`,
    recording: `<div id="recording" class="overlay-surface overlay-reading" aria-label="Recording" hidden>
      <span class="overlay-lamp" data-lit data-tone="critical"></span><span id="duration" class="overlay-value"></span></div>`,
    autoStabilization: toggle('stabilize', 'Stabilization', 'U', AutoStabilization),
    depthHold: toggle('hold', 'Depth Hold', 'O', DepthHold),
    takePhoto: toggle('photo', 'Take photo', 'P', photo_camera),
    attitudeScientific: scientificAttitude(),
    workIndicator: `<div class="overlay-surface overlay-reading overlay-work" role="meter"
      aria-label="Work" aria-valuemin="0" aria-valuemax="100">
      <span class="overlay-label">Work</span><span class="overlay-value"><span id="work"></span>%</span>
      <span class="overlay-work-track"><span id="effort"></span></span></div>`,
    currentDepth: measurement('depth', 'Depth', 'm'),
    desiredDepth: measurement('target', `<span class="target-label">Target ${edit_outline}</span>`, 'm'),
    waterTemperature: measurement('external', 'Ext', '°C'),
    electronicsTemperature: measurement('internal', 'Int', '°C'),
    currentDraw: measurement('amps', bolt, 'A'),
    batteryLevel: measurement('battery', '<span id="battery-icon"></span>', '%'),
  }
  for (let i = 1; i <= 8; i++) content['thrusterRpm' + i] = measurement('rpm' + i, 'T' + i, 'rpm')
  return piloting.widgets.map(w => `<div class="overlay-cell" data-widget-id="${w.id}" data-widget-type="${w.type}">
    <div data-widget-content style="--widget-text-scale:${isToggle(w) ? 0.86 : 1}">${content[w.type]}</div>
  </div>`).join('')
}

export function createInstruments(root: HTMLElement, sim: Simulation, media: MediaControls) {
  const grid = root.querySelector<HTMLElement>('.overlay-grid')!
  grid.innerHTML = widgets()
  const cells = [...grid.querySelectorAll<HTMLElement>('.overlay-cell')]
  const controls = [...root.querySelectorAll<HTMLElement>('#toolbar .actions,.touch-cluster')]
  const picker = root.querySelector<HTMLFieldSetElement>('#preset')!
  const toggle = root.querySelector<HTMLButtonElement>('#instruments')!
  function showInstruments(show: boolean) {
    grid.classList.toggle('instruments-off', !show)
    toggle.textContent = show ? 'Hide instruments' : 'Show instruments'
    toggle.setAttribute('aria-pressed', String(show))
  }
  toggle.onclick = () => {
    showInstruments(grid.classList.contains('instruments-off'))
    toggle.closest('dialog')!.close()
  }
  function layout() {
    // Match usePresentation in the app. Coordinates are relative to the
    // camera grid, with the whole safe cockpit available for overflow.
    const camera = grid.getBoundingClientRect()
    const scene = root.getBoundingClientRect()
    const styles = getComputedStyle(root)
    const left = parseFloat(styles.paddingLeft)
    const top = parseFloat(styles.paddingTop)
    const bounds = {
      x: scene.x - camera.x + left, y: scene.y - camera.y + top,
      width: scene.width - left - parseFloat(styles.paddingRight),
      height: scene.height - top - parseFloat(styles.paddingBottom),
    }
    const reference = { x: 0, y: 0, width: camera.width, height: camera.height }
    const obstacles = controls.filter(element => !element.closest('dialog'))
      .map(element => element.getBoundingClientRect())
      .filter(rect => rect.width > 0)
      .map(rect => ({ x: rect.x - camera.x, y: rect.y - camera.y, width: rect.width, height: rect.height }))
    const preset: OverlayLayout = picker.querySelector('[value=viewing]:checked') ? viewing : piloting
    const placements = presentWidgets(preset, bounds, { obstacles, reference })
    for (const cell of cells) {
      const rect = placements.get(cell.dataset.widgetId!)
      cell.hidden = !rect
      if (rect) {
        const { x, y, width, height } = rect
        cell.style.cssText = `left:${x}px;top:${y}px;width:${width}px;height:${height}px`
      }
    }
  }
  picker.onclick = event => {
    if (event.target instanceof HTMLInputElement) showInstruments(true)
  }
  picker.onchange = layout
  const observer = new ResizeObserver(layout)
  for (const element of [root, grid, ...controls]) observer.observe(element)
  layout()

  const nodes = new Map([...grid.querySelectorAll<HTMLElement>('[id]')].map(node => [node.id, node]))
  function text(id: string, value: string) {
    const node = nodes.get(id)!
    if (node.textContent !== value) node.textContent = value
  }
  const effort = nodes.get('effort')!
  const work = effort.closest('[role=meter]')!
  const recording = nodes.get('recording')!
  let lastTime = 0, chargeUsed = 0, internal = 23
  let lastBatteryIcon = ''
  function update() {
    const dt = Math.max(0, sim.time - lastTime)
    if (sim.time < lastTime) {
      chargeUsed = 0
      internal = 23
    }
    lastTime = sim.time
    // Estimated sensor channels. The MCU reports unsigned shaft speed.
    const depth = -sim.position.y
    const water = 11.2 - depth * .22
    let amps = 1.8
    for (let i = 0; i < 8; i++) {
      const power = Math.abs(sim.thrusters[i])
      amps += 13 * power * power
      text('rpm' + (i + 1), Math.round(power * 6000).toString())
    }
    chargeUsed += amps * dt / 3600
    const battery = Math.max(0, Math.round(100 * (1 - chargeUsed / 10)))
    const batteryIcon = battery > 70 ? battery_full : battery > 40 ? battery_5_bar : battery > 10 ? battery_2_bar : battery_0_bar
    if (batteryIcon !== lastBatteryIcon) {
      nodes.get('battery-icon')!.innerHTML = batteryIcon
      nodes.get('battery')!.closest<HTMLElement>('.measurement')!.dataset.critical = String(battery <= 10)
      lastBatteryIcon = batteryIcon
    }
    internal += (water + 13 + amps * .65 - internal) * (1 - Math.exp(-dt / 65))
    text('battery', String(battery))
    text('amps', amps.toFixed(0))
    text('external', water.toFixed(1))
    text('internal', internal.toFixed(1))
    text('depth', depth.toFixed(1))
    text('target', sim.desiredDepth.toFixed(1))
    const percent = sim.workPercent.toFixed(0)
    if (work.getAttribute('aria-valuenow') !== percent) {
      text('work', percent)
      work.setAttribute('aria-valuenow', percent)
      effort.style.width = percent + '%'
      effort.style.background = `color-mix(in oklab, var(--instrument-critical) ${percent}%, var(--instrument-active))`
    }
    const delta = sim.stabilized ? (sim.desiredHeading - sim.heading + 540) % 360 - 180 : 0
    text('yaw', sim.stabilized ? `ΔYaw: ${delta.toFixed(1)}°` : '')
    text('pitch', `Pitch: ${sim.pitch.toFixed(1)}°`)
    text('roll', `Roll: ${sim.roll.toFixed(1)}°`)
    nodes.get('desired')!.setAttribute('transform', `translate(${delta / 1.8} ${-sim.desiredPitch / 2}) rotate(${sim.desiredRoll} 50 50)`)
    nodes.get('actual')!.setAttribute('transform', `translate(0 ${-sim.pitch / 2}) rotate(${sim.roll} 50 50)`)
    recording.hidden = !media.recording()
    if (!recording.hidden) {
      const seconds = Math.floor(media.elapsed())
      text('duration', [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':'))
    }
  }
  return update
}
