// Physical key codes and channel signs from Manafish KeyboardBindings and
// computeDirectionVector. Each side of a stick is a separate calibrated input.
export const directions = [
  ['surgeForward', 'surgeBackward'],
  ['swayRight', 'swayLeft'],
  ['heaveDown', 'heaveUp'],
  ['pitchUp', 'pitchDown'],
  ['yawRight', 'yawLeft'],
  ['rollRight', 'rollLeft'],
  ['action1Positive', 'action1Negative'],
  ['action2Positive', 'action2Negative'],
] as const
export const commands = [
  'autoStabilization',
  'depthHold',
  'desiredDepthEntry',
  'desiredDepthIncrease',
  'desiredDepthDecrease',
  'record',
  'objectDetection',
  'takePhoto',
] as const
export type Command = (typeof commands)[number]
export const actions = [...directions.flat(), ...commands]
export type Action = (typeof actions)[number]
export const defaultCodes: Record<Action, string> = {
  surgeForward: 'KeyW',
  surgeBackward: 'KeyS',
  swayRight: 'KeyD',
  swayLeft: 'KeyA',
  heaveDown: 'ShiftLeft',
  heaveUp: 'Space',
  pitchUp: 'KeyI',
  pitchDown: 'KeyK',
  yawRight: 'KeyL',
  yawLeft: 'KeyJ',
  rollRight: 'KeyE',
  rollLeft: 'KeyQ',
  action1Positive: 'Digit1',
  action1Negative: 'Digit2',
  action2Positive: 'Digit3',
  action2Negative: 'Digit4',
  autoStabilization: 'KeyU',
  depthHold: 'KeyO',
  desiredDepthEntry: 'KeyT',
  desiredDepthIncrease: 'ArrowUp',
  desiredDepthDecrease: 'ArrowDown',
  record: 'KeyR',
  objectDetection: 'KeyV',
  takePhoto: 'KeyP',
}
export const labels: Record<Action, string> = {
  surgeForward: 'Surge forward',
  surgeBackward: 'Surge backward',
  swayRight: 'Sway right',
  swayLeft: 'Sway left',
  heaveDown: 'Heave down',
  heaveUp: 'Heave up',
  pitchUp: 'Pitch up',
  pitchDown: 'Pitch down',
  yawRight: 'Yaw right',
  yawLeft: 'Yaw left',
  rollRight: 'Roll right',
  rollLeft: 'Roll left',
  action1Positive: 'Action 1 positive',
  action1Negative: 'Action 1 negative',
  action2Positive: 'Action 2 positive',
  action2Negative: 'Action 2 negative',
  autoStabilization: 'Auto stabilization',
  depthHold: 'Depth hold',
  desiredDepthEntry: 'Desired depth popup',
  desiredDepthIncrease: 'Increase desired depth',
  desiredDepthDecrease: 'Decrease desired depth',
  record: 'Record',
  objectDetection: 'Object detection',
  takePhoto: 'Take photo',
}

type Range = { minValue: number; maxValue: number }
export type KeyboardInput = Range & { key: string }
export type GamepadInput = Range & { input: { Axis: number } | { Button: number } }
export type Keyboard = Record<Action, KeyboardInput | null>
export type Pad = Record<Action, GamepadInput | null>
export type Controls = {
  keyboard: Keyboard
  selectedGamepadId: string | null
  gamepad: Record<string, Pad>
  touchControls: {
    enabled: boolean
    hideWithGamepad: boolean
    swapSides: boolean
    size: 'small' | 'medium' | 'large'
  }
}
export function keyboardDefaults(): Keyboard {
  return Object.fromEntries(
    actions.map((a) => [a, { key: defaultCodes[a], minValue: 0, maxValue: 1 }]),
  ) as Keyboard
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
export function normalize(value: number, binding: Range) {
  const width = binding.maxValue - binding.minValue
  return width ? Math.max(0, Math.min(1, (value - binding.minValue) / width)) : 0
}
export function padValue(bind: GamepadInput | null, pad?: Gamepad) {
  if (!bind || !pad) return 0
  const raw = 'Axis' in bind.input ? pad.axes[bind.input.Axis] : pad.buttons[bind.input.Button]?.value
  return raw === undefined ? 0 : normalize(raw, bind)
}
const factory = controlDefaults()
const standard = padDefaults()
export function directionVector(
  keys: ReadonlySet<string>,
  touch: readonly number[],
  pad?: Gamepad,
  config = factory,
) {
  const bindings = pad && (config.gamepad[pad.id] ?? (config === factory ? standard : undefined))
  function read(action: Action) {
    const kb = config.keyboard[action]
    return (kb ? normalize(+keys.has(kb.key), kb) : 0) + (bindings ? padValue(bindings[action], pad) : 0)
  }
  return directions.map(([positive, negative], i) =>
    Math.max(-1, Math.min(1, read(positive) - read(negative) + (touch[i] ?? 0))),
  )
}

export function connectedPads() {
  try {
    return [...(navigator.getGamepads?.() ?? [])].filter((pad): pad is Gamepad => !!pad?.connected)
  } catch {
    return []
  }
}
