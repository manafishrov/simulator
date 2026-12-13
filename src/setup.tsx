import { Button } from '@manafishrov/ui/button'
import { P } from '@manafishrov/ui/typography'
import { lazy, Suspense } from 'solid-js'
import { render } from 'solid-js/web'
import { System } from '@/features/settings/forms/System'
import { Power } from '@/features/settings/forms/Power'
import { Regulator } from '@/features/settings/forms/regulator'
import { CameraSettingsForm } from '@/features/settings/forms/camera'
import { rovConfigStore } from '@/stores/rovConfig'
import { t } from './i18n'
import { OverlayEditor } from './overlay/editor'
import { defaults, type Profile } from './profile'
import {
  Appearance,
  Backup,
  Controls,
  CsvLogging,
  CustomColours,
  Detection,
} from './settings-forms'
import { createNav, type Tab } from './settings-nav'
import { themeOwner } from './settings/theme'
import { stopThrusterTest } from './settings/thrusterTest'
import type { Telemetry } from './telemetry'
import { recordingFormat } from './video'
import '../.cockpit/features/settings/settings.css'
import './setup.css'

export { formatKeyboardKeyLabel as keyName } from '@/input'

const Calibration = lazy(async () => ({
  default: (await import('@/features/settings/forms/calibration')).Calibration,
}))
const ModelAppearanceEditor = lazy(async () => ({
  default: (await import('@/features/settings/model/ModelAppearanceEditor')).ModelAppearanceEditor,
}))

export function createSetup(
  dialog: HTMLDialogElement,
  profile: Profile,
  save: () => void,
  telemetry: Telemetry,
) {
  const navigate = createNav(dialog, open)
  const simulation = dialog.querySelector<HTMLElement>('#simulation')!
  const panel = dialog.querySelector<HTMLElement>('#configuration')!
  const status = dialog.querySelector<HTMLElement>('#save-status')!
  const shared = { profile, save }
  let active: Tab = 'General'
  let dispose: (() => void) | undefined

  // Shared vehicle forms debounce writes. Submit the last edit when switching
  // pages or returning to the dive before their autosave timer can fire.
  let edited: HTMLFormElement | undefined
  function noteEdit(event: Event) {
    if (
      event.target instanceof Element &&
      ['System', 'Regulator', 'Power', 'Camera'].includes(active)
    ) {
      edited = event.target.closest('form') ?? undefined
    }
  }
  // Selects and sliders can update the form without a native change event.
  for (const event of ['input', 'change', 'pointerdown', 'keydown'])
    panel.addEventListener(event, noteEdit)
  function stop() {
    if (edited?.isConnected) edited.requestSubmit()
    edited = undefined
    dispose?.()
    dispose = undefined
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open) stop()
  })

  function reset(label: string, restore: (fresh: Profile) => void) {
    return (
      <Button
        variant="outline"
        class="mt-6"
        onClick={() => {
          edited = undefined
          restore(defaults())
          save()
          open(active)
        }}
      >
        {label}
      </Button>
    )
  }

  function Page() {
    switch (active) {
      case 'General':
        return null
      case 'Controls':
        return <Controls {...shared} />
      case 'View':
        return <OverlayEditor />
      case 'Appearance':
        return <Appearance />
      case 'Model':
        return (
          <>
            <ModelAppearanceEditor />
            <CustomColours />
          </>
        )
      case 'Calibration':
        return (
          <>
            <figure class="mb-6 flex flex-wrap items-center gap-4">
              <canvas
                id="model-preview"
                class="size-48 max-w-full cursor-grab touch-none rounded-xl bg-muted/40 active:cursor-grabbing"
                aria-label={t('Simulated thruster test')}
              />
              <figcaption class="min-w-40 flex-1 text-sm text-muted-foreground">
                {t(
                  'Test one simulated motor at a time. Drag the model to inspect the rotor. The dive stays paused.',
                )}
                <Button variant="outline" class="mt-2" onClick={stopThrusterTest}>
                  {t('Stop test')}
                </Button>
              </figcaption>
            </figure>
            <Calibration />
            {reset(t('Reset calibration'), (fresh) => {
              profile.thrusterPinSetup = fresh.thrusterPinSetup
              profile.thrusterAllocation = fresh.thrusterAllocation
              profile.nullspaceVectors = fresh.nullspaceVectors
            })}
          </>
        )
      case 'Regulator':
        return (
          <>
            <Regulator />
            {reset(t('Reset regulator'), (fresh) => {
              profile.regulator = fresh.regulator
              profile.directionCoefficients = fresh.directionCoefficients
            })}
          </>
        )
      case 'Power':
        return (
          <>
            <Power />
            {reset(t('Reset power'), (fresh) => {
              profile.power = fresh.power
            })}
          </>
        )
      case 'Camera':
        return (
          <>
            <CameraSettingsForm />
            <P class="mt-6 text-sm text-muted-foreground">
              {window.MediaRecorder?.isTypeSupported(recordingFormat(rovConfigStore.camera))
                ? t('Encoder settings apply to the next recording.')
                : t(
                    'This browser will use its default video format. Encoder settings depend on browser support.',
                  )}
            </P>
            {reset(t('Reset camera'), (fresh) => {
              profile.camera = fresh.camera
              profile.automaticBitrate = fresh.automaticBitrate
            })}
          </>
        )
      case 'Object Detection':
        return <Detection {...shared} />
      case 'CSV logging':
        return <CsvLogging {...shared} telemetry={telemetry} />
      case 'System':
        return (
          <>
            <System />
            <Backup
              {...shared}
              refresh={() => {
                edited = undefined
                open('System')
              }}
              status={status}
            />
          </>
        )
    }
  }

  function open(tab: Tab) {
    stop()
    active = tab
    navigate(tab)
    dialog.querySelector('.setup-body')!.scrollTop = 0
    panel.hidden = tab === 'General'
    simulation.hidden = !panel.hidden
    status.textContent = ''
    if (!panel.hidden) {
      dispose = render(
        () => (
          <Suspense fallback={<progress aria-label={t('Loading settings')} class="w-full" />}>
            <Page />
          </Suspense>
        ),
        panel,
        undefined,
        { owner: themeOwner },
      )
    }
  }
  return { open }
}
