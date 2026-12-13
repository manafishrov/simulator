import { computeDirectionVectorForPad } from '@/input/directionVector'
import { createTouchAxes } from '@/input/touch'
import { readGamepadInput, getConnectedGamepads } from '@/input/gamepad'
import type {
  GamepadBindings,
  KeyboardBindings,
  Config,
  GamepadInput,
  KeyboardKey,
} from '@/stores/configTypes'
import keyCodes from '../vendor/keyboard.json' with { type: 'json' }

export type Controls = Pick<Config, 'keyboard' | 'gamepad' | 'selectedGamepadId' | 'touchControls'>
export type Action = keyof KeyboardBindings
export const actions = Object.keys(keyCodes) as Action[]
type Pad = GamepadBindings
export function keyboardDefaults(): KeyboardBindings {
  return Object.fromEntries(
    actions.map((action) => [
      action,
      { key: keyCodes[action] as KeyboardKey, minValue: 0, maxValue: 1 },
    ]),
  ) as KeyboardBindings
}
export function padDefaults(standard = true): Pad {
  const bindings = Object.fromEntries(actions.map((a) => [a, null])) as Pad
  if (standard) {
    const axis = (Axis: number, maxValue: number) => ({ input: { Axis }, minValue: 0, maxValue })
    const button = (Button: number) => ({ input: { Button }, minValue: 0, maxValue: 1 })
    Object.assign(bindings, {
      surgeForward: axis(1, -1),
      surgeBackward: axis(1, 1),
      swayRight: axis(0, 1),
      swayLeft: axis(0, -1),
      pitchUp: axis(3, -1),
      pitchDown: axis(3, 1),
      yawRight: axis(2, 1),
      yawLeft: axis(2, -1),
      heaveDown: button(6),
      heaveUp: button(7),
      rollLeft: button(4),
      rollRight: button(5),
    })
  }
  return bindings
}
export function controlDefaults(touch = false): Controls {
  return {
    keyboard: keyboardDefaults(),
    selectedGamepadId: null,
    gamepad: {},
    touchControls: { enabled: touch, hideWithGamepad: true, swapSides: false, size: 'medium' },
  }
}

export const connectedPads = getConnectedGamepads
export function padValue(bind: GamepadInput | null, pad?: Gamepad) {
  return readGamepadInput(bind, pad ?? null)
}

// Explicit samples also allow deterministic input replay without browser devices.
export function directionVector(
  keys: Set<string>,
  touch: readonly number[],
  pad?: Gamepad,
  config = controlDefaults(),
) {
  const touchAxes = createTouchAxes()
  touchAxes.forEach((_, i) => (touchAxes[i] = touch[i] ?? 0))
  return computeDirectionVectorForPad(config, { pressedKeys: keys, touchAxes }, pad ?? null)
}
