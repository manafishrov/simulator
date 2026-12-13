import type { Telemetry } from './telemetry'
import { calibrationForm } from './calibration'
import {
  commands,
  connectedPads,
  directions,
  keyboardDefaults,
  labels,
  padDefaults,
  padValue,
  type Action,
  type GamepadInput,
} from './input'
import { button, checkbox, element, field, number, row, select } from './fields'
import { editOverlay } from './overlay/editor'
import { defaults, parseProfile, themes, type Profile } from './profile'
import { createNav, type Tab } from './settings-nav'
import { mountTouchSettings } from './cockpit'
import { modelForm, powerForm, slider, streamForm } from './settings-forms'
import { createElement, Keyboard, Gamepad2, RotateCcw } from 'lucide'
import './themes.css'
import './setup.css'

export const keyName = (code: string) => code.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z])/g, '$1 $2')
const sections: [string, readonly Action[]][] = [
  ['Surge', directions[0]],
  ['Sway', directions[1]],
  ['Heave', ['heaveUp', 'heaveDown']],
  ['Pitch', directions[3]],
  ['Yaw', directions[4]],
  ['Roll', directions[5]],
  ['Actions', [...directions[6], ...directions[7]]],
  ['Stabilization', commands.slice(0, 5)],
  ['Other', commands.slice(5)],
]

function padName({ input }: GamepadInput) {
  return 'Axis' in input ? 'Axis ' + input.Axis : 'Button ' + input.Button
}
function sample(pad: Gamepad) {
  return [...pad.buttons.map((b) => b.value), ...pad.axes]
}

export function createSetup(
  dialog: HTMLDialogElement,
  profile: Profile,
  save: () => void,
  telemetry: Telemetry,
) {
  const navigate = createNav(dialog, open, () => profile.rovName)
  const simulation = dialog.querySelector<HTMLElement>('#simulation')!
  const panel = dialog.querySelector<HTMLElement>('#configuration')!
  const status = dialog.querySelector<HTMLElement>('#save-status')!
  const factory = () => defaults(matchMedia('(pointer: coarse)').matches)
  let active: Tab = 'General'
  let cancel = () => {}
  let frame = 0
  let cleanup = () => {}
  function stop() {
    cancel()
    cancelAnimationFrame(frame)
    cleanup()
    cleanup = () => {}
  }
  dialog.addEventListener('close', stop)
  for (const event of ['gamepadconnected', 'gamepaddisconnected'])
    window.addEventListener(event, () => {
      if (dialog.open && active === 'Controller') open(active)
    })
  function reset(label: string, restore: () => void) {
    panel.append(
      button(label, () => {
        restore()
        save()
        open(active)
      }),
    )
  }
  function bindings(gamepad: boolean) {
    const pads = connectedPads()
    const id = profile.selectedGamepadId
    const current = () => connectedPads().find((p) => p.id === id)
    if (gamepad) {
      const list = [...new Set([...pads.map((p) => p.id), ...Object.keys(profile.gamepad)])]
      const selector = select(
        id ?? '',
        [
          ['', 'Off'],
          ...list.map((key) => [key, key + (pads.some((p) => p.id === key) ? '' : ' (offline)')]),
        ],
        (key) => {
          profile.selectedGamepadId = key || null
          if (key && !Object.hasOwn(profile.gamepad, key))
            profile.gamepad[key] = padDefaults(pads.find((p) => p.id === key)?.mapping === 'standard')
          save()
          open('Controller')
        },
      )
      selector.id = 'gamepad'
      panel.append(
        field('Controller', selector),
        element(
          'p',
          'Press a button to connect. To bind an axis, move it from rest to full travel. Adjust the start and end values to change its range or reverse it.',
        ),
      )
      if (!id || !Object.hasOwn(profile.gamepad, id)) return
    } else {
      panel.append(
        element(
          'p',
          'Select a binding, then hold the new key for half a second. The bar shows the current input. Esc cancels capture.',
        ),
      )
    }
    const pad = id ? profile.gamepad[id] : undefined
    const meters = new Map<Action, HTMLProgressElement>()
    const raw = new Map<Action, HTMLElement>()
    const keys = new Set<string>()
    const listeners = new AbortController()
    cleanup = () => listeners.abort()
    window.addEventListener('keydown', (e) => keys.add(e.code), { signal: listeners.signal })
    window.addEventListener('keyup', (e) => keys.delete(e.code), { signal: listeners.signal })
    window.addEventListener('blur', () => keys.clear(), { signal: listeners.signal })
    const rows = element('div')
    rows.className = 'bindings'
    function draw() {
      rows.replaceChildren()
      for (const [title, fields] of sections) {
        const group = element('section')
        group.append(element('h3', title))
        rows.append(group)
        for (const a of fields) {
          const binding = gamepad ? pad![a] : profile.keyboard[a]
          const label = binding ? ('key' in binding ? keyName(binding.key) : padName(binding)) : 'Unbound'
          const bind = button('', () => capture(a, bind))
          bind.append(createElement(gamepad ? Gamepad2 : Keyboard), element('span', label))
          bind.dataset.bind = a
          bind.setAttribute('aria-label', 'Bind ' + labels[a])
          bind.disabled = gamepad && !current()
          const clear = button('×', () => {
            cancel()
            if (gamepad) pad![a] = null
            else profile.keyboard[a] = null
            save()
            draw()
          })
          clear.replaceChildren(createElement(RotateCcw))
          clear.title = 'Clear ' + labels[a]
          clear.setAttribute('aria-label', clear.title)
          clear.disabled = !binding
          const meter = element('progress')
          meter.max = 1
          meter.value = 0
          meters.set(a, meter)
          const line = row(bind, clear)
          const currentValue = element('span', 'Current 0.00')
          raw.set(a, currentValue)
          const stats = row(
            element('span', 'Min ' + (binding?.minValue.toFixed(2) ?? '–')),
            currentValue,
            element('span', 'Max ' + (binding?.maxValue.toFixed(2) ?? '–')),
          )
          stats.className = 'bind-stats'
          group.append(element('div', labels[a]), line, meter, stats)
          if (binding && 'input' in binding) {
            const ranges = row()
            for (const key of ['minValue', 'maxValue'] as const) {
              const input = number(binding[key], 'Axis' in binding.input ? -1 : 0, 1, (v) => {
                if (binding[key === 'minValue' ? 'maxValue' : 'minValue'] === v) {
                  status.textContent = 'Start and end must differ'
                } else {
                  binding[key] = v
                  save()
                }
                draw()
              })
              input.setAttribute('aria-label', labels[a] + (key === 'minValue' ? ' start' : ' end'))
              ranges.append(input)
            }
            group.append(ranges)
          }
        }
      }
    }
    function capture(a: Action, node: HTMLButtonElement) {
      cancel()
      const caption = node.querySelector('span')!
      caption.textContent = gamepad ? 'Move input…' : 'Press key…'
      node.setAttribute('aria-pressed', 'true')
      const timeout = window.setTimeout(() => cancel(), 8000)
      let raf = 0,
        settle = 0
      function keydown(e: KeyboardEvent) {
        e.preventDefault()
        if (e.code === 'Escape') {
          cancel()
          return
        }
        if (gamepad || e.repeat || !/^[a-zA-Z0-9]{1,30}$/.test(e.code) || /^(Alt|Meta|Control)/.test(e.code))
          return
        if (settle) return
        settle = window.setTimeout(() => {
          const held = keys.has(e.code)
          cancel()
          if (!held) {
            status.textContent = 'Hold the new key for half a second'
            return
          }
          profile.keyboard[a] = { key: e.code, minValue: 0, maxValue: 1 }
          save()
          draw()
        }, 500)
      }
      window.addEventListener('keydown', keydown, true)
      cancel = () => {
        window.removeEventListener('keydown', keydown, true)
        node.removeAttribute('aria-pressed')
        const b = gamepad ? pad![a] : profile.keyboard[a]
        caption.textContent = !b ? 'Unbound' : 'key' in b ? keyName(b.key) : padName(b)
        clearTimeout(timeout)
        clearTimeout(settle)
        cancelAnimationFrame(raf)
        cancel = () => {}
      }
      const device = current()
      if (!gamepad || !device) return
      const initial = sample(device)
      let index = -1,
        until = 0
      function scan(now: number) {
        const p = current()
        if (!p) return cancel()
        const values = sample(p)
        if (index < 0) {
          index = values.findIndex((v, i) => Math.abs(v - initial[i]) >= 0.1)
          if (index >= 0) until = now + 500
        }
        if (index >= 0) {
          const start = initial[index]
          if (now >= until) {
            const input = index < p.buttons.length ? { Button: index } : { Axis: index - p.buttons.length }
            const minValue = Math.round(start * 20) / 20,
              maxValue = Math.round(values[index] * 20) / 20
            if (minValue === maxValue) {
              cancel()
              status.textContent = 'Hold the input for half a second'
              return
            }
            pad![a] = { input, minValue, maxValue }
            cancel()
            save()
            draw()
            return
          }
        }
        raf = requestAnimationFrame(scan)
      }
      raf = requestAnimationFrame(scan)
    }
    draw()
    panel.append(rows)
    function live() {
      const p = gamepad ? current() : undefined
      for (const [action, meter] of meters) {
        const b = gamepad ? pad![action] : profile.keyboard[action]
        const value = !b
          ? 0
          : 'key' in b
            ? +keys.has(b.key)
            : !p
              ? 0
              : 'Axis' in b.input
                ? (p.axes[b.input.Axis] ?? 0)
                : (p.buttons[b.input.Button]?.value ?? 0)
        const progress = gamepad ? padValue(pad![action], p) : value
        if (meter.value !== progress) meter.value = progress
        const label = 'Current ' + value.toFixed(2)
        if (raw.get(action)!.textContent !== label) raw.get(action)!.textContent = label
      }
      frame = requestAnimationFrame(live)
    }
    live()
    if (gamepad && id) {
      reset('Clear bindings', () => {
        profile.gamepad[id] = padDefaults(false)
      })
      if (current()?.mapping === 'standard')
        reset('Standard preset', () => {
          profile.gamepad[id] = padDefaults()
        })
    } else
      reset('Reset keyboard', () => {
        profile.keyboard = keyboardDefaults()
      })
  }
  function open(tab: Tab) {
    stop()
    tab = active = navigate(tab)
    const fresh = factory()
    panel.replaceChildren()
    dialog.querySelector('.setup-body')!.scrollTop = 0
    panel.hidden = tab === 'General'
    simulation.hidden = !panel.hidden
    status.textContent = ''
    const toggle = (label: string, value: boolean, change: (v: boolean) => void) =>
      field(
        label,
        checkbox(value, (v) => {
          change(v)
          save()
        }),
      )
    const numeric = (
      label: string,
      value: number,
      min: number,
      max: number,
      change: (v: number) => void,
      step = 0.05,
    ) =>
      field(
        label,
        number(
          value,
          min,
          max,
          (v) => {
            change(v)
            save()
          },
          step,
        ),
      )
    switch (tab) {
      case 'General':
        break
      case 'Keyboard':
      case 'Controller':
        bindings(tab === 'Controller')
        break
      case 'View':
        editOverlay(panel, profile, save)
        break
      case 'Touch':
        cleanup = mountTouchSettings(panel)
        reset('Reset touch controls', () => (profile.touchControls = fresh.touchControls))
        break
      case 'Appearance': {
        const a = profile.appearance
        panel.append(
          element('strong', 'Mode'),
          row(
            ...['System', 'Light', 'Dark'].map((mode) => {
              const b = button(mode, () => {
                a.mode = mode.toLowerCase()
                save()
                open(tab)
              })
              b.setAttribute('aria-pressed', String(a.mode === mode.toLowerCase()))
              return b
            }),
          ),
          element('strong', 'Themes'),
          row(
            ...themes.map((name) => {
              const b = button(name, () => {
                a.theme = name
                save()
                open(tab)
              })
              b.setAttribute('aria-pressed', String(a.theme === name))
              return b
            }),
          ),
        )
        break
      }
      case 'Model':
        modelForm(panel, profile, save)
        reset('Reset model', () => (profile.modelAppearance = fresh.modelAppearance))
        break
      case 'Calibration':
        cleanup = calibrationForm(panel, profile, save)
        reset('Reset calibration', () => {
          profile.thrusterPinSetup = fresh.thrusterPinSetup
          profile.thrusterAllocation = fresh.thrusterAllocation
          profile.nullspaceVectors = []
        })
        break
      case 'Regulator': {
        const r = profile.regulator,
          c = profile.directionCoefficients
        panel.append(
          toggle('FPV Mode', r.fpvMode, (v) => (r.fpvMode = v)),
          element(
            'p',
            "In FPV mode the pitch regulator follows the pilot's view instead of stabilizing to a fixed angle.",
          ),
        )
        for (const axis of ['pitch', 'yaw', 'roll', 'depth'] as const) {
          const depth = axis === 'depth',
            name = axis[0].toUpperCase() + axis.slice(1)
          panel.append(
            element('strong', name),
            row(
              ...(['kp', 'ki', 'kd'] as const).map((k) =>
                numeric('K' + k[1], r[axis][k], 0, 100, (v) => (r[axis][k] = v), 0.01),
              ),
            ),
            slider(
              name + ' Rate',
              r[axis].rate,
              depth ? 0.1 : 5,
              depth ? 3 : 360,
              depth ? 0.1 : 1,
              depth ? ' m/s' : ' °/s',
              (v) => {
                r[axis].rate = v
                save()
              },
            ),
          )
        }
        panel.append(
          element('strong', 'Direction Coefficients'),
          row(
            ...(['surge', 'heave', 'sway'] as const).map((axis) =>
              numeric(axis[0].toUpperCase() + axis.slice(1), c[axis], 0, 100, (v) => (c[axis] = v), 0.01),
            ),
          ),
        )
        reset('Reset regulator', () => {
          profile.regulator = fresh.regulator
          profile.directionCoefficients = fresh.directionCoefficients
        })
        break
      }
      case 'Power':
        powerForm(panel, profile, save)
        reset('Reset power', () => (profile.power = fresh.power))
        break
      case 'Camera': {
        const c = profile.camera
        streamForm(panel, profile, save)
        panel.append(
          element('strong', 'Image'),
          ...(['exposureValue', 'brightness', 'contrast', 'saturation', 'sharpness'] as const).map((k) => {
            const exposure = k === 'exposureValue',
              brightness = k === 'brightness'
            return slider(
              exposure ? 'Exposure Value' : k[0].toUpperCase() + k.slice(1),
              c[k],
              exposure ? -8 : brightness ? -1 : 0,
              exposure ? 8 : brightness ? 1 : 4,
              exposure ? 0.1 : 0.05,
              '',
              (v) => {
                c[k] = v
                save()
              },
            )
          }),
          element('strong', 'Orientation'),
          toggle('Rotate 180°', c.rotation === 180, (v) => (c.rotation = v ? 180 : 0)),
          toggle('Flip horizontally', c.hflip, (v) => (c.hflip = v)),
          toggle('Flip vertically', c.vflip, (v) => (c.vflip = v)),
        )
        reset('Reset camera', () => {
          profile.camera = fresh.camera
          profile.automaticBitrate = true
        })
        break
      }
      case 'Object Detection': {
        const d = profile.detection
        panel.append(
          toggle('Enable detection', d.enabled, (v) => (d.enabled = v)),
          slider('Confidence threshold', Math.round(d.confidenceThreshold * 100), 0, 100, 1, '%', (v) => {
            d.confidenceThreshold = v / 100
            save()
          }),
          element(
            'p',
            'Simulated confidence depends on the share of the school in frame and its distance from the camera.',
          ),
          toggle('Show labels', d.showLabels, (v) => (d.showLabels = v)),
          toggle('Show track IDs', d.showTrackIds, (v) => (d.showTrackIds = v)),
        )
        break
      }
      case 'CSV logging': {
        panel.append(
          toggle('Blackbox logging', profile.blackbox, (value) => (profile.blackbox = value)),
          element(
            'p',
            'Record depth, attitude, power and thruster telemetry ten times per second during dives. Files stay in this tab until you reload or close it.',
          ),
        )
        if (!telemetry.files.length) panel.append(element('p', 'No CSV files yet.'))
        for (const file of telemetry.files) {
          const title = element('div', file.name)
          title.style.overflowWrap = 'anywhere'
          const download = button('Download', () => {
            const link = element('a')
            link.href = URL.createObjectURL(
              new Blob([file.rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }),
            )
            link.download = file.name
            link.click()
            setTimeout(() => URL.revokeObjectURL(link.href), 1000)
          })
          const remove = button('Delete', () => {
            if (confirm('Delete ' + file.name + '?')) {
              telemetry.remove(file)
              open(tab)
            }
          })
          panel.append(
            title,
            row(
              element('p', file.rows.length - 1 + ' rows · ' + file.rows[0].split(',').length + ' columns'),
              download,
              remove,
            ),
          )
        }
        break
      }
      case 'System': {
        const name = element('input')
        name.value = profile.rovName
        name.maxLength = 32
        name.placeholder = 'Vehicle'
        name.onchange = () => {
          profile.rovName = name.value.trim()
          save()
          dialog.querySelectorAll('.settings-nav-group h2')[1]?.replaceChildren(profile.rovName || 'Vehicle')
        }
        panel.append(
          field('ROV name', name),
          field(
            'Fluid type',
            select(
              profile.fluidType,
              [
                ['freshwater', 'Freshwater'],
                ['saltwater', 'Saltwater'],
              ],
              (v) => {
                profile.fluidType = v
                save()
              },
            ),
          ),
          element(
            'p',
            'The ocean is saltwater. Freshwater calibration will make the pressure sensor report a greater depth.',
          ),
          slider('Smoothing factor', profile.smoothingFactor, 0, 1, 0.01, '', (v) => {
            profile.smoothingFactor = v
            save()
          }),
          element(
            'p',
            'At 1, a movement command takes one second to reach full power. Set this to 0 for direct response.',
          ),
          element('strong', 'Configuration backup'),
        )

        const file = element('input')
        file.type = 'file'
        file.accept = '.json,application/json'
        file.hidden = true
        file.onchange = async () => {
          if (!file.files?.length) return
          try {
            const skipped: string[] = []
            const next = parseProfile(JSON.parse(await file.files[0].text()), profile, skipped)
            Object.assign(profile, next)
            open('System')
            save()
            if (status.textContent === 'Saved on this device') status.textContent = 'Settings imported'
            if (skipped.length)
              status.textContent += ' · Skipped ' + skipped.length + ' unsupported capability widgets'
          } catch {
            status.textContent = 'Could not import these settings. Check the file and instrument types.'
          }
          file.value = ''
        }
        panel.append(
          element(
            'p',
            'Import simulator settings or supported fields from a Manafish configuration. Hardware and network settings are ignored. Achievements stay on this device.',
          ),
          file,
          row(
            button('Import JSON', () => file.click()),
            button('Export JSON', () => {
              const link = element('a')
              link.href = URL.createObjectURL(
                new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' }),
              )
              link.download = 'manafish-simulator.json'
              link.click()
              setTimeout(() => URL.revokeObjectURL(link.href), 1000)
            }),
          ),
        )
        break
      }
    }
  }
  return { open }
}
