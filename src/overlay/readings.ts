import type { ReadingDescriptor } from '@/stores/capabilityTypes'
import { t } from '../i18n'
import type { Simulation } from '../physics'
import type { Telemetry } from '../telemetry'

const instruments = {
  pitch: ['Pitch', 'number', '°'],
  roll: ['Roll', 'number', '°'],
  yaw: ['Heading', 'number', '°'],
  depth: ['Depth', 'number', 'm'],
  desiredPitch: ['Target pitch', 'number', '°'],
  desiredRoll: ['Target roll', 'number', '°'],
  desiredYaw: ['Target heading', 'number', '°'],
  desiredDepth: ['Target depth', 'number', 'm'],
  waterTemperature: ['Water temperature', 'number', '°C'],
  electronicsTemperature: ['Electronics temperature', 'number', '°C'],
  thrusterRpms: ['Thruster speeds', 'numberArray', 'rpm'],
  workIndicatorPercentage: ['Thruster load', 'number', '%'],
  autoStabilization: ['Stabilization', 'boolean', null],
  depthHold: ['Depth hold', 'boolean', null],
  batteryPercentage: ['Battery', 'number', '%'],
  currentDraw: ['Current draw', 'number', 'A'],
} as const

type Reading = keyof typeof instruments
const definitions = {
  ...instruments,
  health: ['System health', 'json', null],
  thrusterControlReady: ['Thrusters ready', 'boolean', null],
  thrusterProtocolState: ['Thruster connection', 'string', null],
  deviceInfo: ['Device information', 'json', null],
  piUndervoltage: ['Pi undervoltage', 'boolean', null],
  escFirmwareUpdate: ['ESC firmware update', 'json', null],
} as const
export const virtualReadings: ReadingDescriptor[] = Object.entries(definitions).map(
  ([key, [name, valueType, unit]]) => ({
    id: 'rov.' + key,
    name: t(name),
    valueType,
    unit,
    customActionId: null,
  }),
)

export function isVirtualReading(id: unknown) {
  return virtualReadings.some((reading) => reading.id === id && reading.valueType !== 'json')
}

export function readings(sim: Simulation, telemetry: Telemetry) {
  return {
    pitch: sim.pitch,
    roll: sim.roll,
    yaw: sim.heading,
    depth: sim.depth,
    desiredPitch: sim.desiredPitch,
    desiredRoll: sim.desiredRoll,
    desiredYaw: sim.desiredHeading,
    desiredDepth: sim.desiredDepth,
    waterTemperature: telemetry.water,
    electronicsTemperature: telemetry.internal,
    thrusterRpms: [...telemetry.rpm],
    workIndicatorPercentage: sim.workPercent,
    autoStabilization: sim.stabilized,
    depthHold: sim.depthHold,
    batteryPercentage: telemetry.battery,
    currentDraw: telemetry.amps,
  } satisfies Record<Reading, number | boolean | number[]>
}
