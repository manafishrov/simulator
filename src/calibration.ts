import { button, element, field, number, row, select } from './fields'
import { computeNullspaceFromAllocation } from './nullspaceComputation'
import { presets } from './presets'
import type { Profile } from './profile'

const pins = [6, 7, 8, 9, 18, 19, 20, 21]
const labels = ['Surge', 'Sway', 'Heave', 'Pitch', 'Yaw', 'Roll', 'Action 1', 'Action 2']

function table(headers: string[]) {
  const container = element('div')
  container.className = 'calibration-table'
  const grid = element('table')
  const header = grid.createTHead().insertRow()
  header.append(...headers.map((name) => element('th', name)))
  container.append(grid)
  const body = grid.createTBody()
  return {
    container,
    add(...items: HTMLElement[]) {
      const line = body.insertRow()
      for (const item of items) line.insertCell().append(item)
    },
  }
}

export function calibrationForm(panel: HTMLElement, profile: Profile, save: () => void) {
  const { identifiers, spinDirections } = profile.thrusterPinSetup
  const names = pins.map((_, i) => String(i + 1))
  const setup = table(['Pin', 'Identifier', 'Spin direction', 'Test', 'RPM'])
  const preview = element('canvas')
  preview.id = 'model-preview'
  preview.setAttribute('aria-label', 'Simulated thruster test')
  let stop = () => {}
  pins.forEach((pin, i) => {
    const id = select(
      String(identifiers[i]),
      names.map((n, j) => [String(j), n]),
      (v) => {
        stop()
        identifiers[i] = Number(v)
        save()
      },
    )
    id.setAttribute('aria-label', 'Pin ' + pin + ' identifier')
    const spin = select(
      String(spinDirections[i]),
      [
        ['1', 'Normal'],
        ['-1', 'Reversed'],
      ],
      (v) => {
        stop()
        spinDirections[i] = Number(v)
        save()
      },
    )
    spin.setAttribute('aria-label', 'Pin ' + pin + ' spin direction')
    const rpm = element('output', '0')
    const test = button('Test', () => {
      const running = preview.dataset.pin === String(i)
      stop()
      if (running) return
      preview.dataset.pin = String(i)
      preview.dataset.spin = String(spinDirections[i])
      test.textContent = 'Stop'
      rpm.textContent = '600'
      const timer = setTimeout(() => stop(), 2500)
      stop = () => {
        clearTimeout(timer)
        delete preview.dataset.pin
        test.textContent = 'Test'
        rpm.textContent = '0'
        stop = () => {}
      }
    })
    test.setAttribute('aria-label', 'Test pin ' + pin)
    setup.add(element('span', String(pin)), id, spin, test, rpm)
  })
  const bench = row(preview, setup.container)
  bench.classList.add('test-bench')
  const allocation = element('div'),
    vectors = element('div')
  const status = element('p')
  status.role = 'status'
  function renderAllocation() {
    const fields = table(['Identifier', ...names])
    labels.forEach((label, j) => {
      fields.add(
        element('span', label),
        ...profile.thrusterAllocation.map((motor, i) => {
          const input = number(
            motor[j],
            -1,
            1,
            (value) => {
              motor[j] = value
              save()
            },
            0.01,
          )
          input.setAttribute('aria-label', label + ' thruster ' + (i + 1))
          return input
        }),
      )
    })
    allocation.replaceChildren(fields.container)
  }
  const preset = select(
    '',
    [['', 'Select a preset…'], ...Object.keys(presets).map((k) => [k, k])],
    (name) => {
      if (!name) return
      profile.thrusterAllocation = structuredClone(presets[name])
      save()
      renderAllocation()
      preset.value = ''
    },
  )
  function renderVectors() {
    const fields = table(['Vector', ...names, ''])
    profile.nullspaceVectors.forEach((vector, i) => {
      fields.add(
        element('span', String(i + 1)),
        ...vector.map((n, j) => {
          const input = number(
            n,
            -1,
            1,
            (value) => {
              if (value !== 0 && Math.abs(value) < 0.2) {
                input.value = String(vector[j])
                status.textContent = 'Use zero or a magnitude of at least 0.2.'
                return
              }
              status.textContent = ''
              vector[j] = value
              save()
            },
            0.01,
          )
          input.setAttribute('aria-label', 'Vector ' + (i + 1) + ' thruster ' + (j + 1))
          return input
        }),
        button('Remove', () => {
          profile.nullspaceVectors.splice(i, 1)
          save()
          renderVectors()
        }),
      )
    })
    const add = button('Add vector', () => {
      profile.nullspaceVectors.push(Array(8).fill(0))
      save()
      renderVectors()
    })
    add.disabled = profile.nullspaceVectors.length >= 8
    const generate = button('Generate nullspace vectors', () => {
      const result = computeNullspaceFromAllocation(profile.thrusterAllocation)
      if (result.type !== 'success') {
        status.textContent = 'No usable vectors for this allocation.'
        return
      }
      if (profile.nullspaceVectors.length && !confirm('Replace the current nullspace vectors?')) return
      profile.nullspaceVectors = result.vectors
      save()
      renderVectors()
    })
    status.textContent = ''
    vectors.replaceChildren(
      profile.nullspaceVectors.length
        ? fields.container
        : element('p', 'No nullspace vectors. Deadzone avoidance is off.'),
      row(add, generate),
      status,
    )
  }
  panel.append(
    element('strong', 'Thruster pin setup'),
    element(
      'p',
      'Test one simulated motor at a time. Drag the model to inspect the rotor. The dive stays paused.',
    ),
    bench,
    element('strong', 'Thruster allocation'),
    element(
      'p',
      'Each column controls one thruster. Set a value from −1 for reverse to 1 for forward. Zero disables that input.',
    ),
    field('Presets', preset),
    allocation,
    element('strong', 'Deadzone Avoidance'),
    element(
      'p',
      'Each vector applies thrust without moving the vehicle. Values must be zero or have a magnitude of at least 0.2.',
    ),
    vectors,
  )
  renderAllocation()
  renderVectors()
  return () => stop()
}
