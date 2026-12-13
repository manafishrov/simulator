import './styles.css'
import { createEffect, createSignal, onCleanup, Show, type JSX } from 'solid-js'
import { render } from 'solid-js/web'
import { LocaleProvider } from '@manafishrov/ui'
import { Toaster } from '@manafishrov/ui/toaster'
import { Button } from '@manafishrov/ui/button'
import Back from '~icons/material-symbols/arrow-back'
import Arrow from '~icons/material-symbols/arrow-upward'
import Book from '~icons/material-symbols/menu-book-outline'
import Chart from '~icons/material-symbols/map-outline'
import Close from '~icons/material-symbols/close'
import Keyboard from '~icons/material-symbols/keyboard-outline'
import Light from '~icons/material-symbols/flashlight-on-outline'
import Pause from '~icons/material-symbols/pause'
import Search from '~icons/material-symbols/search'
import Settings from '~icons/material-symbols/settings-outline'
import Sound from '~icons/material-symbols/volume-up-outline'
import Muted from '~icons/material-symbols/volume-off-outline'
import { SceneTools } from '@/features/cockpit/SceneTools'
import { SystemHealthPopover } from '@/features/header/SystemHealthPopover'
import { RecordingButton } from '@/features/header/RecordingButton'
import { TouchControls, createTouchControlsShown } from '@/features/touchControls'
import { createTouchAxes } from '@/input/touch'
import { configStore } from '@/stores/config'
import { recordingShownInScene } from '@/stores/cockpitView'
import { recordingStore, setRecordingStore } from '@/stores/recording'
import { isMobile } from '@/lib/platform'
import { connectVehicle, hydrate } from './virtual/transport'
import { pilotInputs } from './virtual/inputs'
import { mountTheme } from './settings/theme'
import { Telemetry } from './telemetry'
import { createInstruments, type MediaControls } from './overlay/instruments'
import { storageKey, type Profile } from './profile'
import type { Simulation } from './physics'
import { locale, t } from './i18n'
import './hud.css'

function Sheet(props: { id: string; title: string; children: JSX.Element }) {
  let dialog!: HTMLDialogElement
  return (
    <dialog
      id={props.id}
      ref={(element) => {
        dialog = element
      }}
      aria-labelledby={props.id + '-title'}
      onClick={(event) => {
        if (event.target !== dialog) return
        const rect = dialog.getBoundingClientRect()
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          dialog.close()
      }}
    >
      <header>
        <strong id={props.id + '-title'}>{props.title}</strong>
        <Button
          id={props.id + '-close'}
          variant="ghost"
          size="icon"
          aria-label={t('Close')}
          onClick={() => dialog.close()}
        >
          <Close />
        </Button>
      </header>
      {props.children}
    </dialog>
  )
}

function SettingsShell(props: { sim: Simulation; lights: boolean; toggleLights: () => void }) {
  let dialog!: HTMLDialogElement
  const [speed, setSpeed] = createSignal(props.sim.currentSpeed)
  return (
    <dialog
      ref={(element) => {
        dialog = element
      }}
      id="options"
      class="settings-shell"
      aria-label={t('Settings')}
    >
      <aside class="settings-nav">
        <button
          type="button"
          class="settings-back"
          aria-label={t('Back')}
          id="options-close"
          onClick={() => dialog.close()}
        >
          <Back />
          <span>{t('Back')}</span>
        </button>
        <div class="settings-nav-title">{t('Settings')}</div>
        <button class="settings-search-button" aria-label={t('Search settings')}>
          <Search />
        </button>
        <div class="settings-search">
          <input
            type="search"
            placeholder={t('Search settings')}
            aria-label={t('Search settings')}
          />
        </div>
        <nav class="settings-index" aria-label={t('Settings sections')} />
      </aside>
      <main class="settings-main">
        <div class="setup-body">
          <div class="settings-page">
            <h1 tabindex="-1" />
            <p id="page-description" />
            <section id="simulation">
              <label for="weather">{t('Dive conditions')}</label>
              <select id="weather">
                <option value="daylight">{t('Daylight')}</option>
                <option value="calm">{t('Calm morning')}</option>
                <option value="sunset">{t('Sunset')}</option>
                <option value="squall">{t('Passing squall')}</option>
                <option value="night">{t('Moonlight')}</option>
              </select>
              <label for="sound">{t('Underwater sounds')}</label>
              <select id="sound">
                <option value="on">{t('On')}</option>
                <option value="off">{t('Off')}</option>
              </select>
              <label for="graphics">{t('Rendering')}</label>
              <select id="graphics">
                <option value="auto">{t('Automatic')}</option>
                <option value="speed">{t('Performance')}</option>
                <option value="full">{t('Full resolution')}</option>
              </select>
              <div class="options-row">
                <Button
                  id="light"
                  variant="outline"
                  aria-pressed={props.lights}
                  data-pressed={props.lights || undefined}
                  onClick={props.toggleLights}
                >
                  <Light />
                  {t('Lights')}
                </Button>
              </div>
              <label for="current">
                {t('Current strength')}{' '}
                <output id="nominal" for="current">
                  {speed().toFixed(2)} m/s
                </output>
              </label>
              <input
                type="range"
                id="current"
                min="0"
                max="1"
                step="0.01"
                value={speed()}
                onInput={(event) => {
                  props.sim.currentSpeed = event.currentTarget.valueAsNumber
                  setSpeed(props.sim.currentSpeed)
                }}
              />
              <dl id="conditions">
                <div>
                  <dt>
                    {t('Local current')} <Arrow />
                  </dt>
                  <dd>
                    <span id="flow" /> m/s
                  </dd>
                </div>
                <div>
                  <dt>{t('Speed')}</dt>
                  <dd>
                    <span id="speed" /> m/s
                  </dd>
                </div>
                <div>
                  <dt>{t('Tether')}</dt>
                  <dd>
                    <span id="payout" /> m
                  </dd>
                </div>
                <div>
                  <dt>{t('Tension')}</dt>
                  <dd>
                    <span id="load" /> N
                  </dd>
                </div>
              </dl>
              <p id="line-route" hidden />
              <p>{t('RPM, power and temperatures are simulated estimates.')}</p>
              <p>
                {t('Lights')} <kbd>F</kbd> {t('Music')} <kbd>M</kbd> {t('Controls')} <kbd>H</kbd>{' '}
                {t('Pause')} <kbd>Esc</kbd>
              </p>
              <p>
                {t('Relief from')}{' '}
                <a
                  href="https://registry.opendata.aws/terrain-tiles/"
                  target="_blank"
                  rel="noopener"
                >
                  Mapzen Terrain Tiles
                </a>{' '}
                · NOAA ETOPO1
              </p>
              <p>
                <a href="https://github.com/manafishrov/simulator" target="_blank" rel="noopener">
                  {t('Source code')}
                </a>
                {' · '}
                <a
                  href="https://github.com/manafishrov/simulator/blob/47cfd2abf61b8db6eed259c7437c50e29d2d1c81/README.md#third-party-models"
                  target="_blank"
                  rel="noopener"
                >
                  {t('Model credits')}
                </a>
              </p>
            </section>
            <section id="configuration" />
          </div>
        </div>
        <small id="save-status" role="status" />
      </main>
    </dialog>
  )
}

export function createHud(sim: Simulation, media: MediaControls, profile: Profile) {
  const root = document.getElementById('hud')!
  root.setAttribute('data-menu', '')
  const telemetry = new Telemetry()
  telemetry.update(sim, profile)
  const [lights, setLights] = createSignal(true)
  const [music, setMusic] = createSignal(true)
  const touch = createTouchAxes()
  let paused = false
  const toggleLights = () => setLights((value) => !value)
  const toggleMusic = () => setMusic((value) => !value)
  function save() {
    const status = document.getElementById('save-status')!
    sim.controller.configure(profile)
    hydrate()
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile))
      status.textContent = t('Saved on this device')
    } catch {
      status.textContent = t('Storage unavailable · Changes last for this session')
    }
    instruments.refresh()
  }
  connectVehicle(sim, media, profile, save)
  sim.controller.configure(profile)
  setRecordingStore({ webrtcConnected: true })
  function Hud() {
    const sticks = createTouchControlsShown()
    const [pilot, setPilot] = createSignal(false)
    const observer = new MutationObserver(() => setPilot(!root.hasAttribute('data-menu')))
    observer.observe(root, { attributes: true, attributeFilter: ['data-menu'] })
    onCleanup(() => observer.disconnect())
    createEffect(() => {
      root.toggleAttribute('data-touch', sticks())
      window.dispatchEvent(new Event('cockpit-geometry-change'))
    })
    createEffect(() => {
      const wanted = recordingStore.isRecording
      if (wanted !== media.recording()) media.toggleRecording()
      if (wanted !== media.recording())
        setRecordingStore({ isRecording: media.recording(), startTime: undefined })
    })
    return (
      <LocaleProvider locale={locale()}>
        <div
          class="cockpit"
          classList={{ 'cockpit--sticks': sticks() }}
          data-touch-size={configStore.touchControls.size}
        >
          <div class="cockpit-scene">
            <div class="cockpit-camera instrument-material" data-camera-frame="">
              <div id="live-overlay" />
              <aside id="pilot-clue" class="camera-feedback" hidden aria-label={t('Dive hint')} />
            </div>
          </div>
          <Show when={sticks()}>
            <TouchControls axes={touch} />
          </Show>
          <div id="toolbar">
            <div id="tools" class="actions cockpit-toolbar cockpit-toolbar--start cockpit-surface">
              <Button
                id="pause"
                class="header-action"
                variant="ghost"
                size="icon"
                title={t('Pause (Esc)')}
                aria-label={t('Pause (Esc)')}
                onClick={togglePause}
              >
                <Pause />
              </Button>
              <Show when={pilot()}>
                <SystemHealthPopover isMac={false} />
              </Show>
            </div>
            <div
              id="scene-actions"
              class="actions cockpit-toolbar cockpit-toolbar--end cockpit-surface"
            >
              <Show when={pilot()}>
                <RecordingButton compact={isMobile} showDuration={!recordingShownInScene()} />
                <SceneTools />
              </Show>
            </div>
          </div>
        </div>
        <nav id="extras">
          <button id="map" title={t('Dive map')}>
            <Chart />
            <span>{t('Dive map')}</span>
          </button>
          <button id="log" title={t('Dive log')}>
            <Book />
            <span>
              {t('Dive log')} <output id="finds" />
            </span>
          </button>
          <button
            id="settings"
            title={t('Simulation settings')}
            onClick={() => void openSettings(false)}
          >
            <Settings />
            <span>{t('Settings')}</span>
          </button>
          <button id="help" title={t('Controls (H)')} onClick={() => void openSettings(true)}>
            <Keyboard />
            <span>{t('Controls')}</span>
          </button>
          <button
            id="music"
            aria-pressed={music()}
            aria-label={music() ? t('Mute music (M)') : t('Play music (M)')}
            onClick={toggleMusic}
          >
            <Show when={music()} fallback={<Muted />}>
              <Sound />
            </Show>
            <span>{t('Music')}</span>
          </button>
        </nav>
        <Sheet id="chart" title={t('Dive map')}>
          <div id="chart-content" />
        </Sheet>
        <Sheet id="journal" title={t('Dive log')}>
          <div id="journal-content" />
        </Sheet>
        <SettingsShell sim={sim} lights={lights()} toggleLights={toggleLights} />
        <Toaster />
      </LocaleProvider>
    )
  }
  render(Hud, root)
  const instruments = createInstruments(root, sim, telemetry)
  mountTheme(profile, save)
  const options = document.querySelector<HTMLDialogElement>('#options')!
  const inputs = pilotInputs(root, touch, {
    pause: togglePause,
    help: () => void openSettings(true),
    music: toggleMusic,
    light: toggleLights,
  })
  let setup: ReturnType<typeof import('./setup').createSetup> | undefined
  let opening = false
  async function openSettings(controls: boolean) {
    if (opening || options.open) return
    if (!root.hasAttribute('data-menu')) togglePause()
    opening = true
    try {
      setup ??= (await import('./setup')).createSetup(options, profile, save, telemetry)
      setup.open(controls ? 'Controls' : 'General')
      const get = (id: string) => document.getElementById(id)!
      get('conditions').hidden = !paused
      get('flow').textContent = sim.current.length().toFixed(2)
      get('speed').textContent = sim.velocity.length().toFixed(2)
      get('payout').textContent = sim.payout.toFixed(1)
      get('load').textContent = sim.tension.toFixed(1)
      get('line-route').hidden = !paused || sim.routedLine < 0.1
      get('line-route').textContent = t(
        '{length} m of line under cover. Retrace your approach to clear the tether.',
        { length: sim.routedLine.toFixed(1) },
      )
      const arrow = get('conditions').querySelector('svg')!
      arrow.style.transform =
        'rotate(' +
        ((Math.atan2(sim.current.x, -sim.current.z) * 180) / Math.PI - sim.heading) +
        'deg)'
      arrow.style.visibility = sim.current.lengthSq() > 0 ? '' : 'hidden'
      get('launch').inert = true
      options.show()
      options.querySelector('h1')!.focus({ preventScroll: true })
    } finally {
      opening = false
    }
  }
  options.addEventListener('close', () => {
    if (!options.open) document.getElementById('launch')!.inert = false
  })
  window.addEventListener('keydown', (event) => {
    if (!options.open || event.defaultPrevented || event.key !== 'Escape' || event.repeat) return
    if (
      document.querySelector(
        '[data-scope][data-part=content][data-state=open], [role=alertdialog], #model-preview[data-pin], #controls [role=status]:not(:empty)',
      )
    )
      return
    event.preventDefault()
    options.close()
  })
  function togglePause() {
    inputs.stop()
    paused = !paused
    hud.onPause(paused)
    if (!paused && media.recording())
      setRecordingStore('startTime', Date.now() - media.elapsed() * 1000)
  }
  const hud = {
    get music() {
      return music()
    },
    get lights() {
      return lights()
    },
    get paused() {
      return paused
    },
    onPause: (_paused: boolean) => {},
    togglePause,
    disablePilot() {
      root.setAttribute('data-menu', '')
      inputs.stop()
    },
    telemetry,
    profile,
    finishRecording() {
      setRecordingStore({ isRecording: false, startTime: undefined })
    },
    axes: () => inputs.axes(),
    update() {
      instruments.update()
      if (recordingStore.isRecording && !media.recording())
        setRecordingStore({ isRecording: false, startTime: undefined })
    },
  }
  return hud
}
