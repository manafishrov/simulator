import { unwrap } from 'solid-js/store'
import {
  receiveCapabilityCatalog,
  receiveCapabilitySamples,
  resetCapabilities,
} from '@/stores/capabilities'
import { BUILTIN_SNAPSHOT_PERIOD_MS } from '@/stores/builtinFreshness'
import { setConnectionStatusStore } from '@/stores/connectionStatus'
import { rovStatusStore } from '@/stores/rovStatus'
import pins from '../../manafish.lock.json' with { type: 'json' }
import type { Telemetry } from '../telemetry'
import type { Simulation } from '../physics'
import { readings, virtualReadings } from './readings'

// Send the same catalogue and samples as the Pi. The app projects these into
// its status and telemetry stores for the controls, preview and instruments.
export function connectInstruments(sim: Simulation, telemetry: Telemetry) {
  let sequence = 0
  let confirmAt = 0
  let previous: Record<string, number | boolean | number[]> = {}
  const status = {
    thrusterControlReady: true,
    thrusterProtocolState: 'ready',
    piUndervoltage: false,
    health: { imuHealthy: true, pressureSensorHealthy: true, mcuHealthy: true },
    deviceInfo: {
      ...unwrap(rovStatusStore.deviceInfo),
      mcuFirmwareVersion: 'Simulator ' + pins['mcu-firmware'].revision.slice(0, 7),
      mcuFirmwareVersionStatus: 'reported',
      escFirmwareVersionStatus: 'notReported',
    },
    escFirmwareUpdate: unwrap(rovStatusStore.escFirmwareUpdate),
  }
  resetCapabilities()
  setConnectionStatusStore({ isConnected: true, delay: 0 })
  receiveCapabilityCatalog({
    version: 1,
    readings: virtualReadings,
    actions: [],
    customActions: [],
  })
  function publish() {
    const time = performance.now()
    const timestamp = Date.now()
    const sample = readings(sim, telemetry)
    // Match the Pi's change-only stream between full freshness confirmations.
    const confirm = time >= confirmAt
    if (confirm) confirmAt = time + BUILTIN_SNAPSHOT_PERIOD_MS
    sequence++
    const samples = []
    for (const [key, value] of Object.entries(confirm ? { ...sample, ...status } : sample)) {
      if (!confirm) {
        const last = previous[key]
        if (value === last) continue
        if (Array.isArray(value) && Array.isArray(last) && value.every((rpm, i) => rpm === last[i]))
          continue
      }
      samples.push({ id: 'rov.' + key, timestamp, sequence, value })
    }
    previous = sample
    if (samples.length) receiveCapabilitySamples({ version: 1, samples })
  }
  publish()
  return publish
}
