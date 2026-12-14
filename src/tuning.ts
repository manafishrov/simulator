import {
  THRUSTER_PRESETS,
  type ThrusterPresetRow,
} from '@/features/settings/forms/calibration/thrusterPresets'
import factory from './factory.json' with { type: 'json' }
export const axes = ['pitch', 'roll', 'yaw', 'depth'] as const
export type Tuning = Omit<typeof factory, 'nullspaceVectors'> & { nullspaceVectors: number[][] }

export function factoryTuning(): Tuning {
  const tuning = structuredClone(factory)
  const channels: (keyof ThrusterPresetRow)[] = [
    'surge',
    'sway',
    'heave',
    'pitch',
    'yaw',
    'roll',
    'action1',
    'action2',
  ]
  const { rows } = THRUSTER_PRESETS[1]
  tuning.thrusterAllocation = channels.map((_, i) => channels.map((axis) => rows[axis]?.[i] ?? 0))
  return tuning
}

export function tuningValues({
  regulator,
  directionCoefficients,
  power,
  smoothingFactor,
  fluidType,
  thrusterPinSetup,
  thrusterAllocation,
  nullspaceVectors,
}: Tuning) {
  if (!Number.isFinite(smoothingFactor) || smoothingFactor < 0 || smoothingFactor > 1)
    throw new RangeError('Invalid smoothing factor')
  if (fluidType !== 'saltwater' && fluidType !== 'freshwater')
    throw new TypeError('Invalid fluid type')
  const result: number[] = []
  const push = (n: number, min = 0, max = 100) => {
    if (!Number.isFinite(n) || n < min || n > max)
      throw new RangeError('Value outside the regulator range')
    result.push(n)
  }
  for (const axis of axes) {
    const { kp, ki, kd, rate } = regulator[axis]
    push(kp)
    push(ki)
    push(kd)
    if (axis === 'depth') push(rate, 0.1, 3)
    else push(rate, 5, 360)
  }
  push(directionCoefficients.surge)
  push(directionCoefficients.sway)
  push(directionCoefficients.heave)
  push(power.thrustersLimit)
  push(power.actionsLimit)
  push(power.regulatorLimit)
  if (typeof regulator.fpvMode !== 'boolean') throw new TypeError('Invalid FPV mode')
  result.push(+regulator.fpvMode)
  const { identifiers, spinDirections } = thrusterPinSetup
  if (
    ![identifiers, spinDirections, thrusterAllocation].every(
      (row) => Array.isArray(row) && row.length === 8,
    ) ||
    !Array.isArray(nullspaceVectors) ||
    nullspaceVectors.length > 8
  )
    throw new RangeError('Invalid thruster configuration')
  for (const id of identifiers) {
    if (!Number.isInteger(id)) throw new RangeError('Invalid thruster number')
    push(id, 0, 7)
  }
  for (const spin of spinDirections) {
    if (spin !== 1 && spin !== -1) throw new RangeError('Invalid spin direction')
    result.push(spin)
  }
  function vector(row: number[], deadzone = false) {
    if (!Array.isArray(row) || row.length !== 8) throw new RangeError('Expected eight thrusters')
    for (const n of row) {
      if (deadzone && n !== 0 && Math.abs(n) < 0.2)
        throw new RangeError('Value inside thruster deadzone')
      push(n, -1, 1)
    }
  }
  for (const row of thrusterAllocation) vector(row)
  result.push(nullspaceVectors.length)
  for (const row of nullspaceVectors) vector(row, true)
  while (result.length < 168) result.push(0)
  return result
}
