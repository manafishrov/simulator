import assert from 'node:assert/strict'
import { test, vi } from 'vitest'
import { BUILTIN_SNAPSHOT_PERIOD_MS } from '@/stores/builtinFreshness'
import { capabilityStore } from '@/stores/capabilities'
import { connectionStatusStore } from '@/stores/connectionStatus'
import { rovTelemetryStore } from '@/stores/rovTelemetry'
import { hasReceivedStatus, rovStatusStore } from '@/stores/rovStatus'
import { getMcuHealth } from '@/features/header/mcuHealth'
import { connectInstruments } from '../src/overlay/telemetry'
import { isVirtualReading } from '../src/overlay/readings'
import { Simulation } from '../src/physics'
import { Telemetry } from '../src/telemetry'

test('virtual samples drive the app telemetry, status and widget catalogue', () => {
  const sim = new Simulation()
  const telemetry = new Telemetry()
  const publish = connectInstruments(sim, telemetry)
  assert.equal(connectionStatusStore.isConnected, true)
  assert.equal(getMcuHealth(rovStatusStore), 'ready')
  assert(
    hasReceivedStatus([
      'health',
      'thrusterControlReady',
      'deviceInfo',
      'piUndervoltage',
      'escFirmwareUpdate',
    ]),
  )
  assert.match(rovStatusStore.deviceInfo.mcuFirmwareVersion, /^Simulator [a-f0-9]{7}$/)
  assert.equal(rovTelemetryStore.depth, sim.depth)
  for (const { id, valueType } of capabilityStore.catalog.readings) {
    assert.equal(isVirtualReading(id), valueType !== 'json')
    assert.equal(capabilityStore.samples[id].id, id)
  }
  assert(!isVirtualReading('rov.unknown'))
  assert(!isVirtualReading('script.depth'))

  sim.stabilized = true
  sim.desiredDepth = 12.5
  sim.depthHold = true
  sim.step(1 / 120, [0.7, 0.4])
  telemetry.rpm[2] = 789
  telemetry.battery = 57
  publish()
  assert.equal(rovTelemetryStore.desiredDepth, 12.5)
  assert.equal(rovTelemetryStore.thrusterRpms[2], 789)
  assert.equal(rovTelemetryStore.workIndicatorPercentage, sim.workPercent)
  assert.equal(rovStatusStore.batteryPercentage, 57)
  assert.equal(rovStatusStore.autoStabilization, true)
  assert.equal(rovStatusStore.depthHold, true)

  telemetry.rpm[2] = 0
  assert.equal(rovTelemetryStore.thrusterRpms[2], 789, 'RPM updates should be snapshots')
  publish()
  assert.equal(rovTelemetryStore.thrusterRpms[2], 0)
})

test('unchanged readings are only reconfirmed at the app snapshot interval', () => {
  const time = vi.spyOn(performance, 'now').mockReturnValue(0)
  try {
    const telemetry = new Telemetry()
    const publish = connectInstruments(new Simulation(), telemetry)
    const sequence = (key: string) => capabilityStore.samples['rov.' + key].sequence
    const original = sequence('depth')
    telemetry.rpm[4] = 900
    publish()
    const changed = sequence('thrusterRpms')
    assert(changed > original)
    time.mockReturnValue(BUILTIN_SNAPSHOT_PERIOD_MS - 1)
    publish()
    assert.equal(sequence('thrusterRpms'), changed)
    assert.equal(sequence('depth'), original)
    time.mockReturnValue(BUILTIN_SNAPSHOT_PERIOD_MS)
    publish()
    assert(sequence('depth') > original)
    assert(sequence('thrusterRpms') > changed)
    assert(sequence('health') > original)
  } finally {
    time.mockRestore()
  }
})
