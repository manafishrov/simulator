import { actions, controlDefaults, padDefaults, type KeyboardInput, type GamepadInput } from './input.ts'
import { ANCHORS, defaultOverlay, insideGrid, isDiagram, piloting } from './overlay/layout.ts'
import { axes, factoryTuning, tuningValues } from './tuning.ts'

import { balances, cameraDefaults, denoise, maxRate, widths, profiles, levels } from './video.ts'
import { defaultModel, finishes, parts } from './appearance.ts'

export const themes = ['Manafish', 'Anemone', 'Grove', 'Ocean', 'Ember', 'Iris']
export const storageKey = 'manafish.setup.v1'
export function defaults(touch = false) {
  return {
    ...controlDefaults(touch),
    ...factoryTuning(),
    overlay: defaultOverlay(),
    rovName: '',
    blackbox: false,
    appearance: { mode: 'dark', theme: 'Manafish' },
    modelAppearance: defaultModel(),
    camera: cameraDefaults(),
    automaticBitrate: true,
    detection: { confidenceThreshold: 0.4, enabled: false, showLabels: true, showTrackIds: false },
  }
}
export type Profile = ReturnType<typeof defaults>

function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid simulator profile')
}
function checkBinding(binding: KeyboardInput | GamepadInput | null, keyboard: boolean) {
  if (binding === null) return
  check(
    Number.isFinite(binding.minValue) &&
      Number.isFinite(binding.maxValue) &&
      binding.minValue !== binding.maxValue,
  )
  if ('key' in binding) {
    check(
      keyboard &&
        typeof binding.key === 'string' &&
        /^[a-zA-Z0-9]{1,30}$/.test(binding.key) &&
        binding.key !== 'Escape',
    )
    check(binding.minValue === 0 && binding.maxValue === 1)
  } else {
    const i = 'Axis' in binding.input ? binding.input.Axis : binding.input.Button
    check(!keyboard && Number.isInteger(i) && i >= 0)
    const min = 'Axis' in binding.input ? -1 : 0
    check([binding.minValue, binding.maxValue].every((n) => n >= min && n <= 1))
  }
}

// Read only the fields this simulator supports. An app or vehicle backup
// can include unrelated network, firmware and directory settings.
export function parseProfile(raw: unknown, base: Profile, skipped?: string[]): Profile {
  check(raw && typeof raw === 'object')
  const incoming = raw as Partial<Profile>
  check(Object.keys(base).some((k) => Object.hasOwn(incoming, k)))
  const next = structuredClone(base)
  for (const name of [
    'appearance',
    'camera',
    'power',
    'detection',
    'touchControls',
    'directionCoefficients',
  ] as const) {
    const group = next[name]
    const src = incoming[name]
    if (!src) continue
    for (const key of Object.keys(group)) {
      if (Object.hasOwn(src, key)) {
        check(typeof Reflect.get(group, key) === typeof Reflect.get(src, key))
        Reflect.set(group, key, Reflect.get(src, key))
      }
    }
  }
  if (incoming.regulator) {
    next.regulator.fpvMode = incoming.regulator.fpvMode
    for (const name of axes) {
      const { kp, ki, kd, rate } = incoming.regulator[name]
      next.regulator[name] = { kp, ki, kd, rate }
    }
  }
  if ('blackbox' in incoming) {
    check(typeof incoming.blackbox === 'boolean')
    next.blackbox = incoming.blackbox
  }
  if ('rovName' in incoming) {
    check(typeof incoming.rovName === 'string' && incoming.rovName.length <= 32)
    next.rovName = incoming.rovName
  }
  if (incoming.smoothingFactor !== undefined) next.smoothingFactor = incoming.smoothingFactor
  if (incoming.fluidType !== undefined) next.fluidType = incoming.fluidType
  if (incoming.thrusterPinSetup !== undefined) {
    const { identifiers, spinDirections } = incoming.thrusterPinSetup
    next.thrusterPinSetup = structuredClone({ identifiers, spinDirections })
  }
  if (incoming.thrusterAllocation !== undefined)
    next.thrusterAllocation = structuredClone(incoming.thrusterAllocation)
  if (incoming.nullspaceVectors !== undefined)
    next.nullspaceVectors = structuredClone(incoming.nullspaceVectors)
  tuningValues(next)
  if (incoming.automaticBitrate !== undefined) {
    check(typeof incoming.automaticBitrate === 'boolean')
    next.automaticBitrate = incoming.automaticBitrate
  }
  const { width, height, framerate, cropFov, awb, denoise: filter, bitrate, keyframeInterval } = next.camera
  check(Object.hasOwn(profiles, next.camera.profile) && Object.hasOwn(levels, next.camera.level))
  check(widths.includes(width) && height === width * 0.75)
  check(Number.isInteger(framerate) && framerate >= 1 && framerate <= maxRate(width, cropFov))
  check(
    bitrate >= 1e6 &&
      bitrate <= 25e6 &&
      Number.isInteger(keyframeInterval) &&
      keyframeInterval >= 1 &&
      keyframeInterval <= 300,
  )
  check(Object.hasOwn(balances, awb) && Object.hasOwn(denoise, filter))
  const { brightness, contrast, saturation, sharpness, exposureValue, rotation } = next.camera
  check(
    brightness >= -1 && brightness <= 1 && [contrast, saturation, sharpness].every((n) => n >= 0 && n <= 4),
  )
  check(exposureValue >= -8 && exposureValue <= 8 && (rotation === 0 || rotation === 180))
  check(['light', 'dark', 'system'].includes(next.appearance.mode) && themes.includes(next.appearance.theme))
  if (incoming.modelAppearance)
    for (const part of parts) {
      const { color, material } = incoming.modelAppearance.parts[part]
      check(typeof color === 'string' && (color === 'translucent' || /^#[0-9a-f]{6}$/i.test(color)))
      check(typeof material === 'string' && finishes.includes(material))
      next.modelAppearance.parts[part] = { color, material }
    }
  check(next.detection.confidenceThreshold >= 0 && next.detection.confidenceThreshold <= 1)
  check(next.power.minBatteryVoltage > 0 && next.power.maxBatteryVoltage > next.power.minBatteryVoltage)
  check(['small', 'medium', 'large'].includes(next.touchControls.size))
  if (incoming.keyboard)
    for (const action of actions) {
      const b = incoming.keyboard[action]
      checkBinding(b, true)
      next.keyboard[action] = b && { key: b.key, minValue: b.minValue, maxValue: b.maxValue }
    }
  if (incoming.gamepad) {
    check(typeof incoming.gamepad === 'object' && !Array.isArray(incoming.gamepad))
    next.gamepad = Object.fromEntries(
      Object.entries(incoming.gamepad).map(([id, bindings]) => {
        const pad = padDefaults(false)
        for (const action of actions) {
          const b = bindings[action]
          checkBinding(b, false)
          if (b) {
            const input = 'Axis' in b.input ? { Axis: b.input.Axis } : { Button: b.input.Button }
            pad[action] = { input, minValue: b.minValue, maxValue: b.maxValue }
          }
        }
        return [id, pad]
      }),
    )
  }
  if ('selectedGamepadId' in incoming) {
    check(typeof incoming.selectedGamepadId === 'string' || incoming.selectedGamepadId === null)
    next.selectedGamepadId = incoming.selectedGamepadId
  }
  if (incoming.overlay) {
    const { activeLayoutId, layouts } = incoming.overlay
    check(
      Array.isArray(layouts) && layouts.length && new Set(layouts.map((l) => l.id)).size === layouts.length,
    )
    check(layouts.some((l) => l.id === activeLayoutId))
    next.overlay = {
      activeLayoutId,
      layouts: layouts.map((l) => {
        check(
          typeof l.id === 'string' &&
            typeof l.name === 'string' &&
            l.name.trim() &&
            l.columns === 64 &&
            l.rows === 48,
        )
        check(Array.isArray(l.widgets) && l.widgets.length <= (64 * 48) / 9)
        // A hardware or script capability has no live provider in the browser.
        // Keep the rest of the layout and report any omissions on import.
        const widgets = l.widgets
          .filter((w) => {
            if (w.type !== 'capability') return true
            skipped?.push(w.id)
            return false
          })
          .map((w) => {
            const template = piloting.widgets.find((t) => t.type === w.type || (isDiagram(t) && isDiagram(w)))
            check(template && typeof w.id === 'string' && w.id.length && Object.hasOwn(ANCHORS, w.anchor))
            check(
              [w.column, w.row, w.columnSpan, w.rowSpan].every(Number.isInteger) &&
                w.columnSpan > 0 &&
                w.rowSpan > 0,
            )
            const { type, column, row, columnSpan, rowSpan, anchor } = w
            return { id: w.id, type, column, row, columnSpan, rowSpan, anchor }
          })
        const layout = { id: l.id, name: l.name, columns: 64, rows: 48, widgets }
        check(
          new Set(widgets.map((w) => w.id)).size === widgets.length &&
            widgets.every((w) => insideGrid(layout, w)),
        )
        return layout
      }),
    }
  }
  return next
}

export function loadProfile() {
  const base = defaults(matchMedia('(pointer: coarse)').matches)
  try {
    return parseProfile(JSON.parse(localStorage.getItem(storageKey) ?? 'null'), base)
  } catch {
    return base
  }
}
