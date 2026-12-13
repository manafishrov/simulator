import { Button } from '@manafishrov/ui/button'
import { createMemo, createSignal, onCleanup, Show } from 'solid-js'
import { render } from 'solid-js/web'
import ArrowDown from '~icons/material-symbols/arrow-downward'
import type { createClue } from '../clues'
import { t } from '../i18n'
import type { LossCause } from '../loss'

type Reading = ReturnType<ReturnType<typeof createClue>['read']>
export type DiveReport = {
  cause: LossCause
  depth: number
  seconds: number
  distance: number
  finds: number
}
type Menu =
  | { phase: 'preparing' | 'ready' | 'rolling' | 'pilot' | 'failed' }
  | { phase: 'paused'; charge: number; surface: boolean }
  | { phase: 'lost'; report: DiveReport }

type Actions = {
  start: () => void
  resume: () => void
  swap: () => void
  preview: () => Reading
  resetClue: () => void
}

function status(menu: Menu) {
  switch (menu.phase) {
    case 'paused':
      return t('Dive paused · {charge}% charge', { charge: menu.charge })
    case 'lost': {
      const depth = menu.report.depth.toFixed(1)
      return menu.report.cause === 'battery'
        ? t('Battery depleted at {depth} m', { depth })
        : t('Housing flooded at {depth} m', { depth })
    }
    case 'failed':
      return t('Could not load the model')
    default:
      return t('Open water')
  }
}

function summary(menu: Menu) {
  if (menu.phase !== 'lost') return ''
  const { seconds, distance, finds } = menu.report
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  const count = finds === 1 ? t('1 new find') : t('{finds} new finds', { finds })
  return t('{time} underwater · {metres} m travelled · {count}', {
    time,
    metres: Math.round(distance),
    count,
  })
}

// Only the home screen and cue text are reactive. The camera rig and vehicle
// continue to run on the simulation clock, even as the menu fades out.
export function createLaunchMenu(actions: Actions) {
  const [menu, setMenu] = createSignal<Menu>({ phase: 'preparing' })
  const [hints, setHints] = createSignal(false)
  const [reading, setReading] = createSignal<Reading>()
  const phase = () => menu().phase
  const paused = () => phase() === 'paused'
  const failed = () => phase() === 'failed'
  const rolling = () => phase() === 'rolling'
  const ready = () => paused() || phase() === 'ready' || phase() === 'lost'
  const active = () => phase() !== 'pilot'
  const surface = () => {
    const current = menu()
    return current.phase === 'paused' && current.surface
  }
  const pilot = document.getElementById('pilot-clue')!
  const extras = document.getElementById('extras')!
  const host = document.createElement('div')
  document.body.append(host)
  let still!: HTMLCanvasElement
  let resume!: HTMLButtonElement

  function toggleHint() {
    const enabled = setHints((value) => !value)
    if (!enabled) actions.resetClue()
  }
  function deploy() {
    if (failed()) location.reload()
    else if (ready()) actions.start()
  }
  function keydown(event: KeyboardEvent) {
    if (!active() || event.altKey || event.ctrlKey || event.metaKey || event.code === 'Tab') return
    if (document.querySelector('dialog[open]') || event.defaultPrevented) return
    if (rolling() || phase() === 'preparing') {
      event.preventDefault()
      return
    }
    if (event.repeat) return
    if (event.code === 'Escape' && paused()) {
      event.preventDefault()
      actions.resume()
    } else if (event.code === 'KeyM' || event.code === 'KeyH') {
      document.getElementById(event.code === 'KeyM' ? 'music' : 'help')?.click()
    } else if (
      event.target === document.body &&
      (event.code === 'Enter' || event.code === 'Space')
    ) {
      event.preventDefault()
      if (paused()) actions.resume()
      else deploy()
    }
  }

  function Home() {
    // A new launch has no assigned location until the drop starts.
    const preview = createMemo(() => (paused() && hints() ? actions.preview() : undefined))
    window.addEventListener('keydown', keydown, true)
    onCleanup(() => window.removeEventListener('keydown', keydown, true))
    return (
      <>
        <section
          id="launch"
          hidden={!active()}
          inert={phase() === 'preparing' || rolling()}
          classList={{ paused: paused(), lost: phase() === 'lost', rolling: rolling() }}
        >
          <div class="brand">
            <img src="/icon.png" alt="" />
            {t('ROV Simulator')}
          </div>
          <div class="titles">
            <div class="location">
              <span id="state">{status(menu())}</span>
            </div>
            <h1 hidden={!!preview()}>Manafish</h1>
            <p id="report" hidden={phase() !== 'lost'}>
              {summary(menu())}
            </p>
            <div id="clue" hidden={!preview()} aria-live="polite">
              <strong>{preview()?.course}</strong>
              <p>{preview()?.text}</p>
            </div>
            <div class="launch-actions flex flex-wrap items-center gap-3">
              <Button
                id="resume"
                ref={(node) => {
                  resume = node
                }}
                hidden={!paused()}
                onClick={actions.resume}
              >
                {t('Resume dive')}
              </Button>
              <Button id="swap" variant="outline" hidden={!surface()} onClick={actions.swap}>
                {t('Swap battery')}
              </Button>
              <Button id="deploy" disabled={phase() === 'preparing'} onClick={deploy}>
                {failed()
                  ? t('Reload model')
                  : paused() || phase() === 'lost'
                    ? t('New dive')
                    : t('Launch ROV')}
                <Show when={!failed()}>
                  <ArrowDown aria-hidden="true" />
                </Show>
              </Button>
              <Show when={!failed()}>
                <Button
                  id="hint"
                  variant="ghost"
                  role="switch"
                  aria-checked={hints()}
                  aria-controls="clue pilot-clue"
                  onClick={toggleHint}
                >
                  <span aria-hidden="true" />
                  {t('Dive hints')}
                </Button>
              </Show>
            </div>
          </div>
          <Show when={!failed()}>{extras}</Show>
        </section>
        <canvas
          id="postcard"
          ref={(node) => {
            still = node
          }}
          hidden={!paused() && phase() !== 'lost'}
        />
      </>
    )
  }
  render(Home, host)
  render(
    () => (
      <>
        <i
          aria-hidden="true"
          hidden={reading()?.turn === undefined}
          style={{ rotate: (reading()?.turn ?? 0) + 'deg' }}
        />
        <div>
          <strong>{reading()?.course}</strong>
          <p>{reading()?.text}</p>
        </div>
      </>
    ),
    pilot,
  )

  return {
    active,
    ready,
    rolling,
    hints,
    still,
    show(next: Menu) {
      if (next.phase === 'pilot') resume.blur()
      else pilot.hidden = true
      setMenu(next)
    },
    guide(value: Reading) {
      setReading(value)
      pilot.hidden = false
    },
  }
}
