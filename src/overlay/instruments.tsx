import { render } from 'solid-js/web'
import type { JSX } from 'solid-js'
import { Measurement } from '../app/features/overlay/Measurement'
import { formatCurrentDraw } from '../app/features/overlay/currentDraw'
import { thrusterRpmFor } from '../app/features/overlay/thrusterRpm'
import { createInstances } from './instances'
import type { Telemetry } from '../telemetry'
import type { Simulation } from '../physics'
import {
  AutoStabilization,
  DepthHold,
  battery_0_bar,
  battery_2_bar,
  battery_5_bar,
  battery_full,
  bolt,
  edit_outline,
  photo_camera,
} from './icons'
import { isToggle, piloting, sizes } from './layout'
import { presentWidgets } from './presentation'
import type { Profile } from '../profile'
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
function attitudeIndicator() {
  const lines = [-90, -60, -30, -15, 0, 15, 30, 60, 90]
    .map(
      (deg) => `
    <g transform="translate(0 ${deg / 2})">
      <path d="M10 50H90" stroke="currentColor" stroke-width=".5" stroke-opacity=".5"/>
      <text x="7.5" y="52.5" font-size="5" text-anchor="end">${deg}°</text>
      <text x="92.5" y="52.5" font-size="5">${deg}°</text>
    </g>`,
    )
    .join('')
  const labels = [90, -45, 0, 45, -90, -45, 0, 45, 90]
  const ticks = labels
    .map((label, i) => {
      const angle = (i - 4) * 45
      const offset = (Math.abs(angle) === 180 ? 2 : angle === 0 ? -2 : 1) / 1.64
      return `<g transform="rotate(${angle} 50 50)">
      <path d="M50 7.5V12.5" stroke="currentColor"/>
      <text x="50" y="17" font-size="6" text-anchor="middle" alignment-baseline="middle"
        transform="rotate(${-angle} 50 17) translate(0 ${offset})">${label}°</text>
    </g>`
    })
    .join('')
  const ladder = Array.from({ length: 37 }, (_, i) => {
    const angle = 5 * (i - 18)
    if (!angle) return '<path d="M-100 50H200" stroke="white"/>'
    const width = angle % 10 ? 10 : 20
    return `<g transform="translate(50 ${50 - (angle * 100) / 120})">
      <path d="M-${width} 0H${width}" stroke="white" stroke-width=".5"/>
      ${width === 20 ? `<text x="-22" y="2" fill="white" font-size="5" text-anchor="end">${angle}</text><text x="22" y="2" fill="white" font-size="5">${angle}</text>` : ''}
    </g>`
  }).join('')
  const rollTicks = [-90, -60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60, 90]
    .map((angle) => {
      const tick = [0, 45, -45].includes(angle)
        ? '<path d="M50 10l-2 -4h4z" fill="white"/>'
        : `<path d="M50 10V${Math.abs(angle) > 45 ? 8 : 6}" stroke="white"/>`
      return `<g transform="rotate(${angle} 50 50)">${tick}</g>`
    })
    .join('')
  return `<div class="overlay-surface" id="attitude">
    <canvas id="attitude-model"></canvas>
    <svg viewBox="-5 -5 110 110" fill="currentColor" aria-label="Attitude">
      <g class="classic-face" transform="translate(-5 -5) scale(1.1)">
        <defs><clipPath id="classic-clip"><circle cx="50" cy="50" r="45"/></clipPath></defs>
        <g id="horizon" clip-path="url(#classic-clip)">
          <g id="ladder">
            <path d="M-100 -250H200V50H-100Z" fill="#4A90D9"/>
            <path d="M-100 50H200V350H-100Z" fill="#6B4226"/>
            ${ladder}
          </g>
        </g>
        <path d="M10 50A40 40 0 0 1 90 50" stroke="white" fill="none"/>
        ${rollTicks}
        <path id="roll-pointer" d="M50 10l-2 4.5h4z" fill="white"/>
        <path d="M23 50H44.5M55.5 50H77M41 50A9 9 0 0 0 59 50M50 51.5V61" stroke="#FFD700" stroke-linecap="round" stroke-width="1.8" fill="none"/>
        <circle cx="50" cy="50" r="2.8" fill="#FFD700"/>
      </g>
      <g class="scientific-face">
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
      </g><g class="attitude-readings" font-size="6">
        <text id="yaw" x="10" y="15"></text>
        <text id="pitch" x="10" y="90"></text>
        <text id="roll" x="60" y="90"></text>
      </g>
    </svg>
  </div>`
}

function measurement(id: string, label: JSX.Element, unit: string) {
  const value = <Measurement class="overlay-reading" label={label} value={<span id={id} />} unit={unit} />
  return <div class="overlay-surface overlay-readings">
    {id === 'target'
      ? <div class="overlay-reading-action"><button id="edit" aria-label="Desired depth (m)" title="Desired depth (T)">{value}</button></div>
      : value}
  </div>
}

function toggle(id: string, label: string, key: string, icon: string) {
  return <div class="overlay-surface overlay-controls">
    <button id={id} aria-label={label} title={label + ' (' + key + ')'} class="overlay-control">
      <span class="overlay-control-icon" innerHTML={icon} />
    </button>
  </div>
}

function Widgets() {
  const content: Record<string, JSX.Element> = {
    connectionStatus: <div class="overlay-surface overlay-reading overlay-connection" title="Local simulation">
      <span class="overlay-lamp" data-lit="" /><span class="overlay-value">0 ms</span>
    </div>,
    recording: <div id="recording" class="overlay-surface overlay-reading" aria-label="Recording" hidden>
      <span class="overlay-lamp" data-lit="" data-tone="critical" /><span id="duration" class="overlay-value" />
    </div>,
    autoStabilization: toggle('stabilize', 'Stabilization', 'U', AutoStabilization),
    depthHold: toggle('hold', 'Depth Hold', 'O', DepthHold),
    takePhoto: toggle('photo', 'Take photo', 'P', photo_camera),
    workIndicator: <div class="overlay-surface overlay-reading overlay-work" role="meter"
      aria-label="Work" aria-valuemin="0" aria-valuemax="100">
      <span class="overlay-label">Work</span><span class="overlay-value"><span id="work" />%</span>
      <span class="overlay-work-track"><span id="effort" /></span>
    </div>,
    currentDepth: measurement('depth', 'Depth', 'm'),
    desiredDepth: measurement('target', <span class="target-label">Target <span innerHTML={edit_outline} /></span>, 'm'),
    waterTemperature: measurement('external', 'Ext', '°C'),
    electronicsTemperature: measurement('internal', 'Int', '°C'),
    currentDraw: measurement('amps', <span innerHTML={bolt} />, 'A'),
    batteryLevel: measurement('battery', <span id="battery-icon" />, '%'),
  }
  for (let i = 1; i <= 8; i++) content['thrusterRpm' + i] = measurement('rpm' + i, 'T' + i, 'rpm')
  return piloting.widgets.map(w =>
    <div class="overlay-cell" data-template={w.id} data-widget-id={w.id} data-widget-type={w.type}>
      {w.type === 'attitudeScientific'
        ? <div data-widget-content="" innerHTML={attitudeIndicator()} />
        : <div data-widget-content="" style={{ '--widget-text-scale': isToggle(w) ? 0.86 : 1 }}>{content[w.type]}</div>}
    </div>)
}

export function createInstruments(
  root: HTMLElement,
  sim: Simulation,
  media: MediaControls,
  profile: Profile,
  save: () => void,
  telemetry: Telemetry,
) {
  const grid = root.querySelector<HTMLElement>('.overlay-grid')!
  render(Widgets, grid)
  const instances = createInstances(grid)
  const controls = [...root.querySelectorAll<HTMLElement>('#toolbar .actions,.touch-cluster,#pilot-clue')]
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
      x: scene.x - camera.x + left,
      y: scene.y - camera.y + top,
      width: scene.width - left - parseFloat(styles.paddingRight),
      height: scene.height - top - parseFloat(styles.paddingBottom),
    }
    const reference = { x: 0, y: 0, width: camera.width, height: camera.height }
    const obstacles = controls
      .filter((element) => !element.closest('dialog'))
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0)
      .map((rect) => ({ x: rect.x - camera.x, y: rect.y - camera.y, width: rect.width, height: rect.height }))
    const preset = profile.overlay.layouts.find((l) => l.id === profile.overlay.activeLayoutId)!
    const placements = presentWidgets(preset, bounds, { obstacles, reference })
    for (const [cell, w] of instances.placements) {
      const rect = placements.get(w.id)
      cell.hidden = !rect
      if (rect) {
        const size = sizes(w).findIndex(([x, y]) => w.columnSpan === x && w.rowSpan === y)
        cell
          .querySelector<HTMLElement>('[data-widget-content]')!
          .style.setProperty('--widget-text-scale', String([0.86, 1, 1.3][size] ?? 1))
        const { x, y, width, height } = rect
        cell.style.cssText = `left:${x}px;top:${y}px;width:${width}px;height:${height}px`
      }
    }
  }
  picker.onclick = (event) => {
    if (event.target instanceof HTMLInputElement) showInstruments(true)
  }
  let classic = false
  function refresh() {
    const layoutWidgets = profile.overlay.layouts.find(
      (l) => l.id === profile.overlay.activeLayoutId,
    )!.widgets
    classic = layoutWidgets.some((w) => w.type === 'attitudeClassic')
    instances.place(layoutWidgets)
    picker.innerHTML = '<legend>Overlay layout</legend>'
    for (const item of profile.overlay.layouts) {
      const label = document.createElement('label')
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.name = 'layout'
      radio.value = item.id
      radio.checked = profile.overlay.activeLayoutId === item.id
      radio.onchange = () => {
        profile.overlay.activeLayoutId = item.id
        save()
      }
      label.append(radio, item.name)
      picker.append(label)
    }
    layout()
  }
  const observer = new ResizeObserver(layout)
  for (const element of [root, grid, ...controls]) observer.observe(element)
  layout()

  const nodes = new Map([...grid.querySelectorAll<HTMLElement>('[id]')].map((node) => [node.id, node]))
  function text(id: string, value: string) {
    const node = nodes.get(id)!
    if (node.textContent !== value) node.textContent = value
  }
  const effort = nodes.get('effort')!
  const work = effort.closest('[role=meter]')!
  const recording = nodes.get('recording')!
  let lastBatteryIcon = ''
  function update() {
    const { battery, water, amps, internal, rpm } = telemetry
    const depth = sim.depth
    for (let i = 0; i < 8; i++) {
      text('rpm' + (i + 1), String(thrusterRpmFor(i, profile.thrusterPinSetup.identifiers, rpm)))
    }
    const batteryIcon =
      battery > 70
        ? battery_full
        : battery > 40
          ? battery_5_bar
          : battery > 10
            ? battery_2_bar
            : battery_0_bar
    if (batteryIcon !== lastBatteryIcon) {
      nodes.get('battery-icon')!.innerHTML = batteryIcon
      nodes.get('battery')!.closest<HTMLElement>('.measurement')!.dataset.critical = String(battery <= 10)
      lastBatteryIcon = batteryIcon
    }
    text('battery', String(battery))
    text('amps', formatCurrentDraw(amps))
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
    const delta = sim.stabilized ? ((sim.desiredHeading - sim.heading + 540) % 360) - 180 : 0
    text('yaw', sim.stabilized ? `ΔYaw: ${delta.toFixed(1)}°` : '')
    text('pitch', `Pitch: ${sim.pitch.toFixed(1)}°`)
    text('roll', `Roll: ${sim.roll.toFixed(1)}°`)
    if (classic) {
      nodes.get('ladder')!.setAttribute('transform', `translate(0 ${(sim.pitch * 100) / 120})`)
      nodes.get('roll-pointer')!.setAttribute('transform', `rotate(${-sim.roll} 50 50)`)
      nodes.get('horizon')!.setAttribute('transform', `rotate(${-sim.roll} 50 50)`)
    }
    nodes
      .get('desired')!
      .setAttribute(
        'transform',
        `translate(${delta / 1.8} ${-sim.desiredPitch / 2}) rotate(${sim.desiredRoll} 50 50)`,
      )
    nodes.get('actual')!.setAttribute('transform', `translate(0 ${-sim.pitch / 2}) rotate(${sim.roll} 50 50)`)
    recording.hidden = !media.recording()
    if (!recording.hidden) {
      const seconds = Math.floor(media.elapsed())
      text(
        'duration',
        [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':'),
      )
    }
    instances.sync()
  }
  return { update, refresh }
}
