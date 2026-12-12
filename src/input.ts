// KeyboardBindings::default, in the app's direction-vector order.
const bindings = [
  ['KeyW', 'KeyS'], ['KeyD', 'KeyA'], ['ShiftLeft', 'Space'],
  ['KeyI', 'KeyK'], ['KeyL', 'KeyJ'], ['KeyE', 'KeyQ'],
  ['Digit1', 'Digit2'], ['Digit3', 'Digit4'],
]
export const movementKeys = new Set(bindings.flat())

export function directionVector(keys: ReadonlySet<string>, touch: readonly number[], pad?: Gamepad) {
  const values = bindings.map(([plus, minus]) => +keys.has(plus) - +keys.has(minus))
  // Optional simulator preset. The app has no selected gamepad by default.
  if (pad) {
    const button = (i: number) => pad.buttons[i]?.value ?? 0
    values[0] -= pad.axes[1] ?? 0
    values[1] += pad.axes[0] ?? 0
    values[2] += button(6) - button(7)
    values[3] -= pad.axes[3] ?? 0
    values[4] += pad.axes[2] ?? 0
    values[5] += button(5) - button(4)
  }
  // Only touch sticks have a circular limit. Combine all sources before
  // clamping each axis so opposite inputs cancel even at full deflection.
  return values.map((v, i) => Math.max(-1, Math.min(1, v + (touch[i] ?? 0))))
}
