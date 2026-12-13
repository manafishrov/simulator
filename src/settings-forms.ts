import { button, checkbox, element, field, number, row, select } from './fields'
import { filaments, finishes, parts, partNames, type Material } from './appearance'
import { balances, bitrate, denoise, maxRate, widths, profiles, levels, recordingFormat } from './video'
import type { Profile } from './profile'

export function slider(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  unit: string,
  change: (v: number) => void,
) {
  const input = number(value, min, max, change, step)
  input.type = 'range'
  input.setAttribute('aria-label', label)
  const output = element('output')
  const control = field(label, input)
  control.className = 'slider'
  control.append(output)
  const update = () => {
    output.textContent = input.value + unit
    input.style.setProperty('--fill', ((input.valueAsNumber - min) / (max - min)) * 100 + '%')
  }
  input.oninput = update
  update()
  return control
}

export function powerForm(panel: HTMLElement, profile: Profile, save: () => void) {
  const p = profile.power
  function limit(key: 'thrustersLimit' | 'actionsLimit' | 'regulatorLimit', label: string) {
    const control = slider(label, p[key], 0, 100, 1, '%', (v) => {
      const accept = () => {
        p[key] = v
        save()
      }
      if (key === 'actionsLimit' || p[key] > 40 || v <= 40) return accept()
      const prompt = element('dialog')
      prompt.className = 'warning'
      prompt.append(
        element('strong', 'High power limit'),
        element(
          'p',
          'Power limits over 40% can cause unexpected movement. Apply this limit to the simulated ROV?',
        ),
        row(
          button('Cancel', () => prompt.close()),
          button('Confirm', () => {
            accept()
            prompt.close()
          }),
        ),
      )
      prompt.onclose = () => {
        const input = control.querySelector('input')!
        input.value = String(p[key])
        input.dispatchEvent(new Event('input'))
        prompt.remove()
      }
      panel.append(prompt)
      prompt.showModal()
    })
    control.classList.add('power-limit')
    return control
  }
  const volts = (key: 'minBatteryVoltage' | 'maxBatteryVoltage') =>
    number(
      p[key],
      0.01,
      1000,
      (v) => {
        if (key === 'minBatteryVoltage' ? v < p.maxBatteryVoltage : v > p.minBatteryVoltage) {
          p[key] = v
          save()
        } else {
          panel.querySelector('p')!.textContent = 'Minimum voltage must be lower than maximum voltage.'
          low.value = String(p.minBatteryVoltage)
          high.value = String(p.maxBatteryVoltage)
        }
      },
      0.01,
    )
  const low = volts('minBatteryVoltage'),
    high = volts('maxBatteryVoltage')
  panel.append(
    limit('thrustersLimit', 'User Maximum Power (Thrusters)'),
    limit('actionsLimit', 'User Maximum Power (Actions)'),
    limit('regulatorLimit', 'Regulator Maximum Power'),
    row(field('Battery Minimum Voltage', low), field('Battery Maximum Voltage', high)),
    element(
      'p',
      'The battery gauge estimates charge from simulated voltage. The stock mixer has no accessories on Action 1 or Action 2.',
    ),
  )
}

export function touchForm(panel: HTMLElement, profile: Profile, save: () => void) {
  const t = profile.touchControls
  const group = element('div')
  group.className = 'touch-settings'
  const preview = element('div')
  preview.className = 'touch-preview'
  preview.innerHTML =
    '<div class="touch-preview-camera"></div><div class="touch-preview-cluster touch-preview-cluster--move"><span class="touch-preview-heave"></span><span class="touch-preview-stick">Move</span></div><div class="touch-preview-cluster touch-preview-cluster--turn"><span class="touch-preview-roll"></span><span class="touch-preview-stick">Turn</span></div>'
  const controls = element('div'),
    extra = element('div')
  function refresh() {
    extra.hidden = !t.enabled
    preview.dataset.enabled = String(t.enabled)
    preview.dataset.swapped = String(t.swapSides)
    preview.dataset.size = t.size
  }
  const toggle = (key: 'enabled' | 'hideWithGamepad' | 'swapSides', label: string, desc: string) => {
    const node = element('div')
    node.append(
      field(
        label,
        checkbox(t[key], (v) => {
          t[key] = v
          refresh()
          save()
        }),
      ),
      element('p', desc),
    )
    return node
  }
  controls.append(
    toggle('enabled', 'Show touch controls', 'Turn this off to pilot with only a controller or keyboard.'),
    extra,
  )
  extra.append(
    toggle(
      'hideWithGamepad',
      'Hide while the controller is connected',
      'The selected controller takes over while it is connected.',
    ),
    toggle('swapSides', 'Swap sides', 'Move and heave on the right, turn and roll on the left.'),
    element('div', 'Size'),
    row(
      ...(['small', 'medium', 'large'] as const).map((size) => {
        const radio = element('input')
        radio.type = 'radio'
        radio.name = 'touch-size'
        radio.checked = t.size === size
        radio.onchange = () => {
          t.size = size
          refresh()
          save()
        }
        return field(size[0].toUpperCase() + size.slice(1), radio)
      }),
    ),
  )
  group.append(preview, controls)
  panel.append(element('p', 'The on-screen sticks in the piloting view.'), group)
  refresh()
}

export function modelForm(panel: HTMLElement, profile: Profile, save: () => void) {
  const preview = element('canvas')
  preview.id = 'model-preview'
  preview.setAttribute('aria-label', 'Drag to rotate Manafish')
  panel.append(preview)
  for (const part of parts) {
    const appearance = profile.modelAppearance.parts[part]
    const color = element('input')
    color.type = 'color'
    color.value = appearance.color === 'translucent' ? '#ffffff' : appearance.color
    const swatch = select('', [['', 'Custom'], ...filaments.map((f) => [f.value, f.name])], (value) => {
      if (value && value !== 'translucent') color.value = value
      appearance.color = value || color.value
      sync()
      save()
    })
    function sync() {
      color.disabled = appearance.color === 'translucent'
      swatch.value = color.disabled ? 'translucent' : appearance.color.toUpperCase()
      if (swatch.selectedIndex < 0) swatch.value = ''
    }
    sync()
    color.oninput = () => {
      appearance.color = color.value
      sync()
      save()
    }
    panel.append(
      row(
        field(partNames[part], color),
        field('Filament', swatch),
        field(
          'Material',
          select(
            appearance.material,
            finishes.map((m) => [m, m.toUpperCase()]),
            (v) => {
              appearance.material = v as Material
              save()
            },
          ),
        ),
      ),
    )
  }
}

export function streamForm(panel: HTMLElement, profile: Profile, save: () => void) {
  const c = profile.camera
  const streams = element('div')
  streams.className = 'stream-settings'
  const labels = ['Lowest', 'Low', 'Standard', 'High', 'Max']
  function tune() {
    c.framerate = Math.min(c.framerate, maxRate(c.width, c.cropFov))
    if (profile.automaticBitrate) c.bitrate = bitrate(c.width, c.framerate)
    save()
    draw()
  }
  function draw() {
    const resolution = select(
      String(c.width),
      widths.map((w, i) => [String(w), labels[i] + ' (' + w + ' × ' + w * 0.75 + ')']),
      (v) => {
        c.width = Number(v)
        c.height = c.width * 0.75
        tune()
      },
    )
    const rate = number(
      c.framerate,
      1,
      maxRate(c.width, c.cropFov),
      (v) => {
        c.framerate = v
        tune()
      },
      1,
    )
    const crop = checkbox(c.cropFov, (v) => {
      c.cropFov = v
      tune()
    })
    crop.disabled = c.width === 1440
    streams.replaceChildren(
      row(field('Resolution', resolution), field('Frame rate', rate)),
      field('Crop FOV', crop),
      field(
        'Automatic bitrate',
        checkbox(profile.automaticBitrate, (v) => {
          profile.automaticBitrate = v
          tune()
        }),
      ),
    )
    if (!profile.automaticBitrate)
      streams.append(
        slider('Bitrate', c.bitrate / 1e6, 1, 25, 1, ' Mbps', (v) => {
          c.bitrate = v * 1e6
          save()
        }),
      )
    const profilePreset = select(
      c.profile,
      Object.keys(profiles).map((key) => [key, key[0].toUpperCase() + key.slice(1)]),
      (v) => {
        c.profile = v as typeof c.profile
        save()
        draw()
      },
    )
    const level = select(
      c.level,
      Object.keys(levels).map((key) => [key, key]),
      (v) => {
        c.level = v as typeof c.level
        save()
        draw()
      },
    )
    const supported = window.MediaRecorder?.isTypeSupported(recordingFormat(c))
    streams.append(
      row(field('H.264 profile', profilePreset), field('H.264 level', level)),
      field(
        'Keyframe interval',
        number(
          c.keyframeInterval,
          1,
          300,
          (v) => {
            c.keyframeInterval = v
            save()
          },
          1,
        ),
      ),
      element(
        'p',
        supported
          ? 'Encoder settings apply to the next recording.'
          : 'This browser will use its default video format. Encoder settings depend on browser support.',
      ),
    )
  }
  draw()
  const filters = ['Auto', 'Off', 'Colour denoise off', 'Fast', 'High quality']
  panel.append(
    element('strong', 'Stream'),
    streams,
    row(
      field(
        'White balance',
        select(
          c.awb,
          Object.keys(balances).map((k) => [k, k[0].toUpperCase() + k.slice(1)]),
          (v) => {
            c.awb = v as typeof c.awb
            save()
          },
        ),
      ),
      field(
        'Denoise',
        select(
          c.denoise,
          Object.keys(denoise).map((k, i) => [k, filters[i]]),
          (v) => {
            c.denoise = v as typeof c.denoise
            save()
          },
        ),
      ),
    ),
  )
}
