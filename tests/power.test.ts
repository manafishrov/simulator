import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Simulation } from '../src/physics.ts'
import { defaults } from '../src/profile.ts'
import { Telemetry, atSurface } from '../src/telemetry.ts'
import { surfaceAt } from '../src/waves.ts'

// At rest the electronics and lights draw 3 A from the simulated 7.5 Ah pack.
const idleSeconds = 2.5 * 3600

test('electricity follows simulated time, lighting and the actual spin of each motor', () => {
  const sim = new Simulation(),
    profile = defaults(),
    meter = new Telemetry()
  const tenPercentUnlit = 1500
  sim.time = tenPercentUnlit
  meter.update(sim, profile, false)
  assert.equal(meter.amps, 1.8)
  assert.equal(meter.charge, 90)
  meter.update(sim, profile, true)
  assert.equal(meter.charge, 90)
  assert.equal(meter.amps, 3)
  sim.thrusters[0] = -0.5
  sim.thrusters[1] = 0.5
  sim.time += 360
  meter.update(sim, profile)
  assert.equal(meter.amps, 9.5)
  const many = new Telemetry()
  sim.time = tenPercentUnlit
  sim.thrusters.fill(0)
  many.update(sim, profile, false)
  sim.thrusters[0] = sim.thrusters[1] = 0.5
  for (let i = 1; i <= 360; ++i) {
    sim.time = tenPercentUnlit + i
    many.update(sim, profile)
  }
  assert(Math.abs(many.charge - meter.charge) < 1e-9)
})

test('stock forward thrust with lights lasts about an hour, with shorter runtime under combined thrust', () => {
  function endurance(axes: number[], lights = true) {
    const sim = new Simulation(),
      profile = defaults(),
      meter = new Telemetry()
    sim.controller.configure(profile)
    // Spool up on the stock controller, then integrate a minute at steady load.
    for (let i = 0; i < 240; i++) sim.step(1 / 120, axes)
    sim.time = 60
    meter.update(sim, profile, lights)
    return 100 / (100 - meter.charge)
  }
  const cruise = endurance([1])
  assert(cruise > 55 && cruise < 65, String(cruise))
  assert(endurance([1], false) > cruise)
  assert(endurance([1, 0, 1]) < cruise)
})

test('each reserve warning fires once per pack and a surface swap keeps the log running', () => {
  const sim = new Simulation(),
    profile = defaults(),
    meter = new Telemetry()
  profile.blackbox = true
  const swapAfter = idleSeconds - 15
  for (const start of [0, swapAfter]) {
    for (const warning of [30, 15, 5]) {
      sim.time = start + idleSeconds * (1 - warning / 100) + 0.1
      meter.update(sim, profile)
      assert.equal(meter.powerEvent(sim), warning)
      assert.equal(meter.powerEvent(sim), undefined)
    }
    sim.time = start + swapAfter
    meter.update(sim, profile)
    assert.equal(meter.battery, 1)
    assert.equal(meter.powerEvent(sim), undefined)
    const file = meter.files[0]
    meter.replacePack()
    meter.update(sim, profile)
    assert.equal(meter.charge, 100)
    assert.equal(meter.battery, 100)
    assert.equal(meter.files[0], file)
  }
})

test('voltage calibration cannot kill or revive a dive and recovery follows the local swell', () => {
  const sim = new Simulation(),
    profile = defaults(),
    meter = new Telemetry()
  profile.power.minBatteryVoltage = 19
  sim.time = idleSeconds / 2
  meter.update(sim, profile)
  assert.equal(meter.battery, 0)
  assert.equal(meter.powerEvent(sim), undefined)
  profile.power.minBatteryVoltage = 14
  sim.time = idleSeconds + 1
  meter.update(sim, profile)
  assert(meter.battery > 0)
  assert.equal(meter.powerEvent(sim), 'lost')
  const wave = surfaceAt(sim.position.x, sim.position.z, sim.worldTime)
  sim.position.y = wave - 0.31
  assert(!atSurface(sim))
  sim.position.y = wave - 0.29
  assert(atSurface(sim))
  assert.equal(meter.powerEvent(sim), 'recovered')
  sim.reset()
  meter.beginDive()
  assert.equal(meter.battery, 100)
  assert.equal(meter.powerEvent(sim), undefined)
})
