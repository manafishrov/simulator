import { rovConfigStore } from '@/stores/rovConfig'
import { rovTelemetryStore, setRovTelemetryStore, type RovTelemetry } from '@/stores/rovTelemetry'

// Only the calibration screen can request a bench run. Its local preview and
// readouts are independent of the paused dive, including the battery and log.
let finished: (() => void) | undefined
let timer: number | undefined
let previous: RovTelemetry['thrusterRpms'] | undefined

export function stopThrusterTest() {
  window.clearTimeout(timer)
  const preview = document.getElementById('model-preview')
  if (preview) {
    delete preview.dataset.pin
    delete preview.dataset.spin
  }
  if (previous) setRovTelemetryStore({ ...rovTelemetryStore, thrusterRpms: previous })
  previous = undefined
  finished?.()
}

export function subscribeThrusterTestEnd(listener: () => void) {
  finished = listener
  return () => {
    finished = undefined
    stopThrusterTest()
  }
}

export async function invoke(command: string, { payload }: { payload: number }) {
  if (command === 'cancel_thruster_test') {
    stopThrusterTest()
    return
  }
  const preview = document.getElementById('model-preview')
  if (
    command !== 'start_thruster_test' ||
    !finished ||
    !preview ||
    previous ||
    !Number.isInteger(payload) ||
    payload < 0 ||
    payload >= 8
  )
    throw Error('Invalid virtual thruster test')
  previous = [...rovTelemetryStore.thrusterRpms]
  const rpm: RovTelemetry['thrusterRpms'] = [0, 0, 0, 0, 0, 0, 0, 0]
  rpm[payload] = 600
  preview.dataset.pin = String(payload)
  preview.dataset.spin = String(rovConfigStore.thrusterPinSetup.spinDirections[payload])
  setRovTelemetryStore({ ...rovTelemetryStore, thrusterRpms: rpm })
  timer = window.setTimeout(stopThrusterTest, 2500)
}
