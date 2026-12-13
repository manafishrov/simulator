import { expect, test, vi } from 'vitest'
import { configStore, setConfig } from '@/stores/config'
import { rovConfigStore } from '@/stores/rovConfig'
import {
  connectVehicle,
  hydrate,
  setRovConfig,
  setDesiredDepth,
  toggleDepthHold,
  toggleAutoStabilization,
} from '../src/virtual/transport'
import { directionVector } from '../src/input'
import { Simulation } from '../src/physics'
import { defaults, parseProfile } from '../src/profile'

function connect() {
  const sim = new Simulation()
  const profile = defaults()
  const save = vi.fn(() => {
    sim.controller.configure(profile)
    hydrate()
  })
  connectVehicle(
    sim,
    { photo: vi.fn(), recording: () => false, toggleRecording: vi.fn(), elapsed: () => 0 },
    profile,
    save,
  )
  return { sim, profile, save }
}

test('the app save queue and vehicle forms share a validated profile without mutating defaults', async () => {
  const { profile, save } = connect()
  const keyboard = structuredClone(profile.keyboard)
  keyboard.surgeForward = { key: 'KeyX', minValue: 1, maxValue: 0 }
  await Promise.all([setConfig({ keyboard }), setConfig({ automaticBitrate: false })])
  expect(configStore.automaticBitrate).toBe(false)
  expect(profile.automaticBitrate).toBe(false)
  expect(profile.keyboard.surgeForward).toEqual(keyboard.surgeForward)
  expect(directionVector(new Set(), [], undefined, profile)[0]).toBe(1)
  expect(directionVector(new Set(['KeyX']), [], undefined, profile)[0]).toBe(0)
  keyboard.surgeForward.key = 'KeyY'
  expect(configStore.keyboard.surgeForward?.key).toBe('KeyX')
  const camera = { ...rovConfigStore.camera, hflip: true }
  await setRovConfig({ camera })
  expect(profile.camera.hflip).toBe(true)
  expect(rovConfigStore.camera.hflip).toBe(true)
  expect(defaults().camera.hflip).toBe(false)
  await expect(
    setRovConfig({ rovName: 'Should not persist', camera: { ...camera, brightness: 9 } }),
  ).rejects.toThrow()
  expect(save).toHaveBeenCalledTimes(3)
  expect(profile.rovName).toBe('')
  expect(profile.camera.brightness).toBe(0)
  expect(parseProfile(JSON.parse(JSON.stringify(profile)), defaults())).toEqual(profile)
})

test('the same depth and stabilisation commands reach the virtual controller', async () => {
  const { sim } = connect()
  await setDesiredDepth(14.5)
  await toggleDepthHold()
  await toggleAutoStabilization()
  sim.step(1 / 120, [])
  expect(sim.depthHold).toBe(true)
  expect(sim.stabilized).toBe(true)
  expect(sim.desiredDepth).toBe(14.5)
})
