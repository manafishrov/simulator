import { defaultRovConfig } from '@/stores/rovConfig'
import { createCamera } from '../src/camera.ts'
import { bitrate, maxRate } from '../src/video.ts'
import { computeNullspaceFromAllocation } from '@/features/settings/forms/calibration/nullspaceComputation'
import {
  THRUSTER_PRESETS,
  type ThrusterPresetRow,
} from '@/features/settings/forms/calibration/thrusterPresets'
const order: (keyof ThrusterPresetRow)[] = [
  'surge',
  'sway',
  'heave',
  'pitch',
  'yaw',
  'roll',
  'action1',
  'action2',
]
const presets = THRUSTER_PRESETS.map(({ rows }) =>
  Array.from({ length: 8 }, (_, i) => order.map((key) => rows[key]?.[i] ?? 0)),
)
import assert from 'node:assert/strict'
import { test, vi } from 'vitest'
import factory from '../src/factory.json' with { type: 'json' }
import { actions, directionVector, padDefaults, padValue } from '../src/input.ts'
import { defaultOverlay, fits } from '../src/overlay/layout.ts'
import { Simulation } from '../src/physics.ts'
import { defaults, parseProfile, loadProfile, storageKey } from '../src/profile.ts'
import { floorAt } from '../src/terrain.ts'

test('only old uncalibrated simulator profiles switch to the app movement preset', (t) => {
  const current = defaults()
  assert.deepEqual(current.thrusterAllocation, presets[1])
  const old = { ...current, thrusterAllocation: factory.thrusterAllocation }
  const storage = new Map([['manafish.setup.v1', JSON.stringify(old)]])
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('localStorage', { getItem: (k: string) => storage.get(k) ?? null })
  t.onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  assert.deepEqual(loadProfile(), current)
  storage.set('manafish.setup.v1', JSON.stringify({ ...old, thrusterAllocation: presets[2] }))
  assert.deepEqual(loadProfile().thrusterAllocation, presets[2])
  storage.set(storageKey, JSON.stringify(old))
  assert.deepEqual(loadProfile(), old)
  assert.deepEqual(parseProfile(old, current), old)
})

test('the app channels combine calibrated gamepad, reassigned keys and touch', () => {
  const config = defaults()
  assert.equal(new Set(actions).size, 24)
  config.keyboard.surgeForward!.key = 'KeyX'
  config.keyboard.swayLeft = null
  const bindings = (config.gamepad.stick = padDefaults(false))
  bindings.surgeForward = { input: { Axis: 0 }, minValue: -0.25, maxValue: -0.75 }
  bindings.depthHold = { input: { Button: 1 }, minValue: 0.25, maxValue: 0.75 }
  const pad = {
    id: 'stick',
    axes: [-0.5],
    buttons: [{ value: 0 }, { value: 0.75 }],
  } as unknown as Gamepad
  assert.equal(padValue(bindings.depthHold, pad), 1)
  assert.equal(padValue(bindings.depthHold), 0)
  assert.deepEqual(
    directionVector(new Set(['KeyW', 'KeyA']), [-0.25, 0.2], pad, config),
    [0.25, 0.2, 0, 0, 0, 0, 0, 0],
  )
  assert.deepEqual(
    directionVector(new Set(['KeyX', 'KeyD']), [], pad, config),
    [1, 1, 0, 0, 0, 0, 0, 0],
  )
  const otherPad = { id: 'different', axes: pad.axes, buttons: pad.buttons } as Gamepad
  assert.equal(directionVector(new Set(), [], otherPad, config)[0], 0)
})

test('supported app settings round trip without vehicle, network or dive state', () => {
  const p = defaults(true)
  p.gamepad.stick = padDefaults()
  p.selectedGamepadId = 'stick'
  p.overlay.activeLayoutId = 'viewing'
  p.keyboard.depthHold = null
  p.regulator.pitch.kd = 0.33
  p.camera.hflip = true
  const restored = parseProfile(
    JSON.parse(JSON.stringify({ ...p, ipAddress: 'ignored', position: [1, 2, 3], launch: 2 })),
    defaults(),
  )
  assert.deepEqual(restored, p)
  assert.equal(parseProfile({ camera: { contrast: 1.5 } }, p).camera.hflip, true)
  assert.equal(p.camera.contrast, 1)
  assert.throws(() => parseProfile({ keyboard: {} }, p))
  assert.throws(() => parseProfile({ camera: { brightness: 2 } }, p))
  assert.throws(() => parseProfile({ power: { thrustersLimit: 120 } }, p))
  assert.throws(() =>
    parseProfile({ regulator: { ...p.regulator, depth: { ...p.regulator.depth, rate: 0 } } }, p),
  )
  assert.throws(() => parseProfile({ touchControls: { size: 'huge' } }, p))
  assert.throws(() => parseProfile({ power: { minBatteryVoltage: 21 } }, p))
  assert.throws(() =>
    parseProfile(
      { keyboard: { ...p.keyboard, record: { key: 'Escape', minValue: 0, maxValue: 1 } } },
      p,
    ),
  )
})

test('invalid overlay edits cannot obscure another instrument or leave the camera grid', () => {
  const overlay = defaultOverlay(),
    layout = overlay.layouts[0],
    link = layout.widgets[0]
  assert(fits(layout, link))
  assert(!fits(layout, { ...link, column: 2 }))
  assert(!fits(layout, { ...link, column: 0 }))
  assert(fits(layout, { ...link, column: 30, row: 25 }))
  link.row = 48
  assert.throws(() => parseProfile({ overlay }, defaults()))
  assert.equal(defaultOverlay().layouts[0].widgets[0].row, 1)
})

test('custom power and depth rate reach the compiled Pico and survive launch', () => {
  const sim = new Simulation(),
    profile = defaults()
  profile.power.thrustersLimit = 45
  profile.regulator.depth.rate = 1.2
  sim.controller.configure(profile)
  sim.reset()
  sim.step(1 / 120, [1])
  assert.deepEqual([...sim.motors], [1450, 1450, 1000, 1000, 1000, 1000, 550, 550])
  sim.depthHold = true
  for (let i = 0; i < 120; i++) sim.step(1 / 120, [0, 0, 1])
  assert(Math.abs(sim.desiredDepth - 7.2) < 0.001)
  profile.power.thrustersLimit = NaN
  assert.throws(() => sim.controller.configure(profile))
  sim.reset()
  sim.step(1 / 120, [1])
  assert.equal(sim.motors[0], 1450)
})

test('the tether pays out past 90 m and depth hold returns to 6 m in current', () => {
  const sim = new Simulation()
  const x = -8,
    z = -183
  assert(floorAt(x, z) < -96)
  sim.reset(0, x, z)
  sim.stabilized = sim.depthHold = true
  for (const target of [95, 6]) {
    sim.desiredDepth = target
    for (let i = 0; i < 230 * 120; i++) sim.step(1 / 120, [])
    assert(Math.abs(sim.depth - target) < 0.1)
    assert(Number.isFinite(sim.tension))
    assert(sim.payout >= target && sim.payout <= 190)
    const tender = sim.tether.at(-1)!
    assert.equal(tender.y, 0)
    assert(Math.hypot(tender.x - sim.position.x, tender.z - sim.position.z) < 25)
  }
})

test('Pi smoothing runs at 60 Hz and the fluid setting calibrates the pressure sensor', () => {
  const profile = defaults(),
    sim = new Simulation()
  profile.smoothingFactor = 1
  profile.fluidType = 'freshwater'
  sim.controller.configure(profile)
  sim.reset()
  assert(Math.abs(sim.depth - (6 * 1029) / 997) < 1e-6)
  for (let i = 0; i < 60; i++) sim.step(1 / 120, [1])
  assert(Math.abs(sim.motors[0] - 1150) <= 1)
  sim.step(1 / 120, [NaN])
  assert.equal(sim.motors[0], 1000)
  sim.reset()
  sim.step(1 / 120, [1])
  assert(Math.abs(sim.motors[0] - 1005) <= 1)
})

test('the pilot camera stays on the optical axis through movement and sensor crop', () => {
  const view = createCamera(),
    sim = new Simulation()
  sim.position.set(-22, -41, 180)
  sim.orientation.setFromAxisAngle(sim.velocity.set(0.4, 0.6, 0.7).normalize(), 1.8)
  view.update(sim, 4 / 3, false)
  const forward = sim.velocity.set(0, 0, -1).applyQuaternion(sim.orientation)
  assert(view.glass.distanceTo(sim.position.clone().addScaledVector(forward, 0.144)) < 1e-8)
  assert(view.camera.quaternion.equals(sim.orientation))
  const pose = view.camera.position.clone()
  assert.equal(view.camera.zoom, 1)
  view.update(sim, 4 / 3, true)
  assert.equal(view.camera.zoom, 2028 / 1332)
  assert(view.camera.position.equals(pose))
  assert.equal(maxRate(1440, true), 40)
  assert.equal(maxRate(1280, true), 51)
  assert.equal(maxRate(640, true), 120)
  assert.equal(maxRate(640, false), 40)
  assert.equal(bitrate(1440, 30), 14e6)
  assert.equal(bitrate(320, 1), 1e6)
  assert.throws(() => parseProfile({ camera: { framerate: 41 } }, defaults()))
})

test('calibration maps actions, power, pin identifiers and spin through the real mixer', () => {
  const sim = new Simulation(),
    profile = defaults()
  const apply = (direction: number[]) => {
    sim.controller.configure(profile)
    sim.reset()
    sim.step(1 / 120, direction)
  }
  profile.thrusterAllocation = structuredClone(presets[0])
  apply([1, 1, 1, 1, 1, 1, 1, 1])
  assert.deepEqual([...sim.motors], Array(8).fill(1000))
  assert.deepEqual(sim.thrusters, Array(8).fill(0))
  profile.thrusterAllocation[1][6] = 1
  profile.thrusterAllocation[0][7] = 1
  profile.thrusterPinSetup.identifiers = [1, 0, 2, 3, 4, 5, 6, 7]
  profile.thrusterPinSetup.spinDirections[0] = -1
  profile.power.actionsLimit = 40
  apply([0, 0, 0, 0, 0, 0, 1, 0.5])
  assert.deepEqual([...sim.motors], [600, 1200, 1000, 1000, 1000, 1000, 1000, 1000])
  assert(sim.thrusters[0] < 0 && sim.thrusters[1] > 0)
  assert(Math.abs(sim.thrusters[0] + 2 * sim.thrusters[1]) < 1e-7)
  assert.deepEqual(parseProfile(profile, defaults()), profile)
  for (const preset of presets) {
    profile.thrusterAllocation = structuredClone(preset)
    apply([1, 1, 1, 1, 1, 1, 1, 1])
    assert(sim.thrusters.every(Number.isFinite))
  }
})

test('app deadzone vectors round trip, and malformed thruster data never reaches WASM', () => {
  const p = defaults()
  const result = computeNullspaceFromAllocation(p.thrusterAllocation)
  assert.equal(result.type, 'success')
  p.nullspaceVectors = result.vectors
  assert.deepEqual(parseProfile(p, defaults()), p)
  const sim = new Simulation()
  sim.controller.configure(p)
  sim.reset()
  sim.step(1 / 120, [0.02])
  assert.equal(sim.motors[0], 1006)
  sim.stabilized = true
  sim.step(1 / 120, [0.02])
  sim.step(1 / 120, [0.02])
  assert(sim.motors.some((n) => Math.abs(n - 1000) > 6))
  for (const bad of [
    { thrusterAllocation: [] },
    { thrusterAllocation: Array(8).fill([1]) },
    { thrusterPinSetup: { ...p.thrusterPinSetup, identifiers: Array(8).fill(8) } },
    { thrusterPinSetup: { ...p.thrusterPinSetup, spinDirections: Array(8).fill(0) } },
    { nullspaceVectors: [Array(8).fill(0.1)] },
    { nullspaceVectors: Array(9).fill(Array(8).fill(1)) },
  ])
    assert.throws(() => parseProfile(bad, p))
})

test('blackbox CSV follows simulation time, separates dives and omits locations', async () => {
  const { Telemetry } = await import('../src/telemetry.ts')
  const log = new Telemetry(),
    sim = new Simulation(),
    p = defaults()
  function second() {
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 120, [1])
      log.update(sim, p)
    }
  }
  second()
  assert.equal(log.files.length, 0)
  p.blackbox = true
  second()
  log.update(sim, p)
  assert.equal(log.files[0].rows.length, 11)
  const [header, ...rows] = log.files[0].rows
  assert.doesNotMatch(header, /launch|position|latitude|longitude/i)
  assert.equal(rows[9].split(',')[1], '0.900')
  assert(rows.every((row) => row.split(',').length === header.split(',').length))
  sim.reset()
  log.beginDive()
  second()
  assert.equal(log.files.length, 2)
  log.remove(log.files[0])
  assert.equal(log.files.length, 1)
})

test('app overlay imports retain independent instances and their original IDs', () => {
  const p = defaults()
  const layout = p.overlay.layouts[0]
  const depth = layout.widgets.find((w) => w.type === 'currentDepth')!
  layout.widgets.push({ ...depth, id: 'currentDepth-2', row: 24, column: 30 })
  assert.deepEqual(parseProfile(p, defaults()), p)
  layout.widgets.push({ ...depth })
  assert.throws(() => parseProfile(p, defaults()))
})

test('a vehicle backup with script widgets still imports its model, calibration and ordinary instruments', () => {
  const p = defaults()
  p.modelAppearance.parts.body = { color: 'translucent', material: 'petg' }
  p.thrusterPinSetup.spinDirections[4] = -1
  const backup = structuredClone(p)
  backup.overlay.layouts[0].widgets.push({
    ...p.overlay.layouts[0].widgets[0],
    type: 'capability',
    id: 'sensor-1',
  })
  const skipped: string[] = []
  assert.deepEqual(parseProfile(backup, defaults(), skipped), p)
  assert.deepEqual(skipped, ['sensor-1'])
})

test('desktop backups with factory appearance and layouts restore over a customised profile', () => {
  const base = defaults()
  base.overlay.activeLayoutId = 'viewing'
  base.modelAppearance.parts.body.color = '#123456'
  const snapshot = JSON.parse(JSON.stringify(defaultRovConfig))
  assert.equal(snapshot.overlay, null)
  assert.equal(snapshot.modelAppearance, null)
  const restored = parseProfile(snapshot, base)
  assert.deepEqual(restored.overlay, defaults().overlay)
  assert.deepEqual(restored.modelAppearance, defaults().modelAppearance)
  assert.equal(restored.camera.bitrate, snapshot.camera.bitrate)
  assert(!Object.hasOwn(restored, 'ipAddress'))
  assert.equal(base.overlay.activeLayoutId, 'viewing')
  restored.overlay.layouts[0].name = ''
  assert.equal(parseProfile(restored, base).overlay.layouts[0].name, '')
})
