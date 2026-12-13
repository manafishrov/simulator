// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'
import { unwrap } from 'solid-js/store'
import { configStore, setConfigStore } from '@/stores/config'
import { createTouchAxes } from '@/input/touch'
import { pilotInputs } from '../src/virtual/inputs'
import { controlDefaults, padDefaults } from '../src/input'

test('the pilot loop releases disconnected pads and clears held inputs in menus', async () => {
  const pad = { id: 'Pilot pad', connected: false, axes: [0, -0.75, 0, 0], buttons: [] }
  const getGamepads = Object.getOwnPropertyDescriptor(navigator, 'getGamepads')
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
  setConfigStore({
    ...unwrap(configStore),
    ...controlDefaults(),
    selectedGamepadId: pad.id,
    gamepad: { [pad.id]: padDefaults() },
  })
  const focused = vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const root = document.createElement('div')
  root.innerHTML = '<div id="toolbar"><button aria-expanded="false"></button></div>'
  document.body.append(root)
  root.setAttribute('data-menu', '')
  const button = root.querySelector('button')!
  const touch = createTouchAxes()
  const inputs = pilotInputs(root, touch, {
    pause: vi.fn(),
    music: vi.fn(),
    light: vi.fn(),
    help: vi.fn(),
  })
  try {
    root.removeAttribute('data-menu')
    await vi.waitFor(() => expect(inputs.axes()[0]).toBe(0))
    pad.connected = true
    await vi.waitFor(() => expect(inputs.axes()[0]).toBe(0.75))
    pad.connected = false
    await vi.waitFor(() => expect(inputs.axes()[0]).toBe(0))
    const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    press('KeyW')
    press('KeyD')
    touch[3] = 0.5
    await vi.waitFor(() => expect(inputs.axes().slice(0, 4)).toEqual([1, 1, 0, 0.5]))
    button.setAttribute('aria-expanded', 'true')
    await vi.waitFor(() => expect(inputs.axes()).toHaveLength(0))
    expect(touch[3]).toBe(0)
    button.setAttribute('aria-expanded', 'false')
    await vi.waitFor(() => expect(inputs.axes().slice(0, 4)).toEqual([0, 0, 0, 0]))
    press('KeyW')
    await vi.waitFor(() => expect(inputs.axes()[0]).toBe(1))
    root.setAttribute('data-menu', '')
    await vi.waitFor(() => expect(inputs.axes()).toHaveLength(0))
  } finally {
    inputs.stop()
    if (getGamepads) Object.defineProperty(navigator, 'getGamepads', getGamepads)
    else Reflect.deleteProperty(navigator, 'getGamepads')
    focused.mockRestore()
    root.remove()
  }
})
