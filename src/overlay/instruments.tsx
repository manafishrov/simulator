import { Show, createSignal, onCleanup } from 'solid-js'
import { render } from 'solid-js/web'
import { Overlay } from '@/features/overlay'
import { RecordingIndicator } from '@/features/overlay/RecordingIndicator'
import { instrumentsShown, recordingShownInScene } from '@/stores/cockpitView'
import { recordingStore } from '@/stores/recording'
import type { Telemetry } from '../telemetry'
import type { Simulation } from '../physics'
import { connectInstruments } from './telemetry'
import '@/features/overlay/depthEditor.css'
import './instruments.css'

export type MediaControls = {
  photo: () => void
  toggleRecording: () => void
  recording: () => boolean
  elapsed: () => number
}

export function createInstruments(root: HTMLElement, sim: Simulation, telemetry: Telemetry) {
  const host = root.querySelector<HTMLElement>('#live-overlay')!
  const options = root.querySelector<HTMLDialogElement>('#options')!
  const publish = connectInstruments(sim, telemetry)
  function update() {
    // Calibration drives the RPM store while the settings panel is open.
    if (!options.open) publish()
  }

  function refresh() {
    if (!root.querySelector('.touch-pad[data-dragging]')) {
      window.dispatchEvent(new Event('cockpit-geometry-change'))
    }
  }

  render(() => {
    const [visible, setVisible] = createSignal(!root.hasAttribute('data-menu'))
    const menu = new MutationObserver(() => {
      const active = !root.hasAttribute('data-menu')
      if (active) update()
      setVisible(active)
    })
    menu.observe(root, { attributes: true, attributeFilter: ['data-menu'] })

    // The app measures .camera-feedback as a layout obstacle. Dive hints
    // can appear or change line count without resizing the camera.
    const resize = new ResizeObserver(refresh)
    for (const element of root.querySelectorAll('#pilot-clue,.cockpit-toolbar,.touch-cluster')) {
      resize.observe(element)
    }
    window.addEventListener('cockpit-control-release', refresh)
    onCleanup(() => {
      window.removeEventListener('cockpit-control-release', refresh)
      menu.disconnect()
      resize.disconnect()
    })

    return (
      <Show when={visible()}>
        <Show when={instrumentsShown()}>
          <Overlay />
        </Show>
        <Show when={recordingStore.isRecording && !recordingShownInScene()}>
          <div class="cockpit-recording instrument-material">
            <RecordingIndicator />
          </div>
        </Show>
      </Show>
    )
  }, host)
  return { update, refresh }
}
