import type { Simulation } from './physics.ts'
import type { Profile } from './profile.ts'

// Column order and 10 Hz sampling follow the firmware's built-in blackbox.
// The simulated vehicle has no geographic position or launch ID in its log.
const columns = [
  'time (UTC)',
  'elapsed (s)',
  'depth (m)',
  'desiredDepth (m)',
  'pitch (°)',
  'roll (°)',
  'yaw (°)',
  'desiredPitch (°)',
  'desiredRoll (°)',
  'desiredYaw (°)',
  'waterTemperature (°C)',
  'electronicsTemperature (°C)',
  'batteryPercentage (%)',
  'currentDraw (A)',
  'workIndicatorPercentage (%)',
  ...Array.from({ length: 8 }, (_, i) => 'thrusterRpms ' + (i + 1) + ' (rpm)'),
  'autoStabilization',
  'depthHold',
  'thrusterControlReady',
  'thrusterProtocolState',
  'piUndervoltage',
]
type Log = { name: string; rows: string[]; started: number }
export class Telemetry {
  readonly files: Log[] = []
  private active?: Log
  private sequence = 0
  private chargeUsed = 0
  private next = 0
  private last = 0
  water = 11.2
  internal = 23
  amps = 1.8
  battery = 100
  readonly rpm = Array<number>(8).fill(0)

  beginDive() {
    this.active = undefined
    this.last = this.next = this.chargeUsed = 0
    this.internal = 23
  }
  remove(file: Log) {
    if (file === this.active) this.active = undefined
    const index = this.files.indexOf(file)
    if (index !== -1) this.files.splice(index, 1)
  }
  update(sim: Simulation, profile: Profile) {
    const dt = sim.time - this.last
    this.last = sim.time
    this.water = 3.5 + 7.7 * Math.exp(-sim.depth / 35)
    this.amps = 1.8
    for (let i = 0; i < 8; i++) {
      const value = sim.thrusters[i]
      this.rpm[i] = Math.round(Math.abs(value) * 6000)
      this.amps += 13 * value * value
    }
    this.chargeUsed += (this.amps * dt) / 3600
    const { minBatteryVoltage, maxBatteryVoltage } = profile.power
    const voltage = 20.5 - 4.5 * Math.min(1, this.chargeUsed / 10)
    this.battery = Math.max(
      0,
      Math.min(
        100,
        Math.round((100 * (voltage - minBatteryVoltage)) / (maxBatteryVoltage - minBatteryVoltage)),
      ),
    )
    this.internal += (this.water + 13 + this.amps * 0.65 - this.internal) * (1 - Math.exp(-dt / 65))
    if (!profile.blackbox) {
      this.active = undefined
      return
    }
    if (!dt || sim.time + 1e-8 < this.next) return
    this.next = sim.time + 0.1
    const now = new Date().toISOString()
    if (!this.active || sim.time - this.active.started >= 3600) {
      const stamp = now.replace(/[-:Z]/g, '').replace(/[T.]/g, '-')
      const name = 'blackbox_recording_' + String(++this.sequence).padStart(12, '0') + '_' + stamp + '.csv'
      this.active = { name, rows: [columns.join(',')], started: sim.time }
      this.files.unshift(this.active)
    }
    this.active.rows.push(
      [
        now,
        (sim.time - this.active.started).toFixed(3),
        ...[
          sim.depth,
          sim.desiredDepth,
          sim.pitch,
          sim.roll,
          sim.heading,
          sim.desiredPitch,
          sim.desiredRoll,
          sim.desiredHeading,
          this.water,
          this.internal,
          this.battery,
          this.amps,
          sim.workPercent,
        ].map((n) => n.toFixed(3)),
        ...this.rpm,
        sim.stabilized,
        sim.depthHold,
        true,
        'simulated',
        false,
      ].join(','),
    )
  }
}
