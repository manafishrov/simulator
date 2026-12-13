import { batch } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { getActiveGamepad } from '@/input/gamepad'
import { configStore, setConfigStore } from '@/stores/config'
import { setPhotoStore } from '@/stores/photo'
import { rovConfigStore, setRovConfigStore, type RovConfig } from '@/stores/rovConfig'
import {
  CONFIRM_HAPTIC_DURATION_MS,
  CONFIRM_HAPTIC_STRONG_MAGNITUDE,
  CONFIRM_HAPTIC_WEAK_MAGNITUDE,
} from '@/tauri/constants'
import { bindConfigWriter } from './core'
import type { MediaControls } from '../overlay/instruments'
import type { Simulation } from '../physics'
import { parseProfile, type Profile } from '../profile'

let vehicle: Simulation
let camera: MediaControls
let profile: Profile
let commit: () => void

// The stores own mutable Solid proxies. Keep their arrays and the simulator's
// editable profile independent so a partially edited form cannot change a dive.
export function hydrate() {
  const {
    keyboard,
    selectedGamepadId,
    gamepad,
    detection,
    automaticBitrate,
    touchControls,
    rovName,
    overlay,
    camera,
    modelAppearance,
    fluidType,
    smoothingFactor,
    regulator,
    directionCoefficients,
    power,
    thrusterAllocation,
    thrusterPinSetup,
    nullspaceVectors,
  } = profile
  batch(() => {
    setConfigStore(
      structuredClone({
        ...unwrap(configStore),
        keyboard,
        selectedGamepadId,
        gamepad,
        detection: { ...unwrap(configStore.detection), ...detection },
        automaticBitrate,
        touchControls,
      }),
    )
    setRovConfigStore(
      structuredClone({
        ...unwrap(rovConfigStore),
        rovName: rovName || 'Manafish',
        overlay,
        camera,
        modelAppearance,
        fluidType,
        smoothingFactor,
        regulator,
        directionCoefficients,
        power,
        thrusterAllocation,
        thrusterPinSetup,
        nullspaceVectors,
      } as RovConfig),
    )
  })
}

export function connectVehicle(
  sim: Simulation,
  media: MediaControls,
  settings: Profile,
  save: () => void,
) {
  vehicle = sim
  camera = media
  profile = settings
  commit = save
  bindConfigWriter(
    ({ keyboard, gamepad, selectedGamepadId, touchControls, automaticBitrate, detection }) =>
      patch({ keyboard, gamepad, selectedGamepadId, touchControls, automaticBitrate, detection }),
  )
  hydrate()
}

function patch(changes: object) {
  const next = parseProfile(unwrap(changes), profile)
  // Preserve other groups' identity while another settings panel is editing them.
  for (const key of Object.keys(changes)) {
    if (Object.hasOwn(next, key)) Reflect.set(profile, key, Reflect.get(next, key))
  }
  commit()
}

export async function setRovConfig(changes: Partial<RovConfig>) {
  patch(changes)
}
export async function setDesiredDepth(depth: number) {
  vehicle.desiredDepth = depth
}
export async function setDepthHold(enabled: boolean) {
  vehicle.depthHold = enabled
}
export async function toggleDepthHold() {
  vehicle.depthHold = !vehicle.depthHold
}
export async function toggleAutoStabilization() {
  vehicle.stabilized = !vehicle.stabilized
}
export async function toggleObjectDetection() {
  profile.detection.enabled = !profile.detection.enabled
  commit()
}
export async function takePhoto() {
  setPhotoStore((previous) => ({ isCapturing: true, flashCount: previous.flashCount + 1 }))
  camera.photo()
  window.setTimeout(() => setPhotoStore('isCapturing', false), 180)
}
export function playConfirmHaptic(id: string | null) {
  getActiveGamepad(id)
    ?.vibrationActuator?.playEffect?.('dual-rumble', {
      duration: CONFIRM_HAPTIC_DURATION_MS,
      weakMagnitude: CONFIRM_HAPTIC_WEAK_MAGNITUDE,
      strongMagnitude: CONFIRM_HAPTIC_STRONG_MAGNITUDE,
    })
    .catch(() => {})
}
export async function invokeAction(_id: string, _phase: string) {
  throw Error('Hardware script actions are unavailable in a virtual dive')
}
