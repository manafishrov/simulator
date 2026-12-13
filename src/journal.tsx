import { Button } from '@manafishrov/ui/button'
import { createSignal, For, onCleanup, Show } from 'solid-js'
import { render } from 'solid-js/web'
import Dive from '~icons/material-symbols/vertical-align-bottom'
import Download from '~icons/material-symbols/download'
import Expand from '~icons/material-symbols/open-in-full'
import Shrink from '~icons/material-symbols/close-fullscreen'
import { references, type Discovery } from './atlas'
import { total } from './discoveries'
import { t } from './i18n'
import type { Simulation } from './physics'
import { createStats } from './stats'
import { createAlbum, type Sight } from './album'
import { speciesIds } from './wildlife'
import './journal.css'

const duration = (value: number) =>
  Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
const distance = (m: number) => (m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m')

function statsSnapshot(stats: ReturnType<typeof createStats>) {
  return {
    active: stats.active,
    persistent: stats.persistent,
    dive: { ...stats.dive },
    totals: { ...stats.totals },
  }
}

function DiveStats(props: {
  stats: ReturnType<typeof statsSnapshot>
  animals: number
  discoveries: number
}) {
  const dive = () => props.stats.dive
  const totals = () => props.stats.totals
  return (
    <>
      <Show when={props.stats.active || dive().seconds > 0}>
        <h3>{props.stats.active ? t('This dive') : t('Last dive')}</h3>
        <dl>
          <div>
            <dt>{t('Dive time')}</dt>
            <dd>{duration(dive().seconds)}</dd>
          </div>
          <div>
            <dt>{t('Distance travelled')}</dt>
            <dd>{distance(dive().metres)}</dd>
          </div>
          <div>
            <dt>{t('Maximum depth')}</dt>
            <dd>{dive().deepest.toFixed(1)} m</dd>
          </div>
        </dl>
      </Show>
      <h3>{t('All dives')}</h3>
      <dl>
        <div>
          <dt>{t('Dives')}</dt>
          <dd>{totals().dives}</dd>
        </div>
        <div>
          <dt>{t('Total distance')}</dt>
          <dd>{distance(totals().metres)}</dd>
        </div>
        <div>
          <dt>{t('Deepest dive')}</dt>
          <dd>{totals().deepest.toFixed(1)} m</dd>
        </div>
        <div>
          <dt>{t('Longest dive')}</dt>
          <dd>{duration(totals().longest)}</dd>
        </div>
        <div>
          <dt>{t('Sites discovered')}</dt>
          <dd>
            {props.discoveries - props.animals} / {total - speciesIds.length}
          </dd>
        </div>
        <div>
          <dt>{t('Species seen')}</dt>
          <dd>
            {props.animals} / {speciesIds.length}
          </dd>
        </div>
      </dl>
      <Show when={!props.stats.persistent}>
        <p>{t('Storage is unavailable. New stats will last until you close this tab.')}</p>
      </Show>
    </>
  )
}

function DiscoveryRow(props: {
  id: Discovery
  photo: { depth: number; url: string } | undefined
  revisit: (id: Discovery) => void
}) {
  const [expanded, setExpanded] = createSignal(false)
  const [name, place, description, url] = references[props.id]
  return (
    <li class="logged" classList={{ enlarged: expanded() }}>
      <Show when={props.photo}>
        {(photo) => (
          <Button
            variant="ghost"
            class="log-photo p-0"
            aria-expanded={expanded()}
            aria-label={
              expanded()
                ? t('Shrink photo of {name}', { name })
                : t('Enlarge photo of {name}', { name })
            }
            onClick={(event) => {
              setExpanded((value) => !value)
              event.currentTarget.scrollIntoView({ block: 'nearest' })
            }}
          >
            <img src={photo().url} alt={t('{name} seen from the ROV', { name })} loading="lazy" />
            <span>
              {photo().depth.toFixed(1)} m{' '}
              {expanded() ? <Shrink aria-hidden="true" /> : <Expand aria-hidden="true" />}
            </span>
          </Button>
        )}
      </Show>
      <div class="min-w-0">
        <strong>{name}</strong>
        <p>{description}</p>
        <div class="log-actions flex flex-wrap items-center">
          <Button
            variant="outline"
            class="revisit"
            data-find={props.id}
            onClick={() => props.revisit(props.id)}
            aria-label={t('New dive here · {name}', { name })}
          >
            <Dive aria-hidden="true" />
            {t('New dive here')}
          </Button>
          <a target="_blank" rel="noopener noreferrer" href={url}>
            {place} ↗
          </a>
          <Show when={props.photo}>
            {(photo) => (
              <a href={photo().url} download={'Manafish-' + props.id + '.jpg'} class="log-download">
                <Download aria-hidden="true" />
                {t('Save photo')}
              </a>
            )}
          </Show>
        </div>
      </div>
    </li>
  )
}

export function createJournal(
  found: Set<Discovery>,
  sim: Pick<Simulation, 'position' | 'time' | 'depth' | 'velocity'>,
  canvas: HTMLCanvasElement,
  revisit: (id: Discovery) => void,
) {
  const scene = document.querySelector<HTMLDialogElement>('#journal')!
  const stats = createStats()
  const sights: Sight[] = []
  const [summary, setSummary] = createSignal(statsSnapshot(stats))
  const [entries, setEntries] = createSignal([...found].reverse())
  const [statsOpen, setStatsOpen] = createSignal(false)
  const [photosAvailable, setPhotosAvailable] = createSignal(true)
  const album = createAlbum(found, canvas, () => {
    if (scene.open) setPhotos(new Map(album.previews))
  })
  const [photos, setPhotos] = createSignal(new Map(album.previews))
  const count = () => entries().length + ' / ' + total
  const animals = () => speciesIds.filter((id) => entries().includes(id)).length
  let body!: HTMLDivElement

  function select(stats: boolean) {
    setStatsOpen(stats)
    body.scrollTop = 0
  }
  function Journal() {
    const saveIfHidden = () => {
      if (document.hidden) stats.save()
    }
    document.addEventListener('visibilitychange', saveIfHidden)
    window.addEventListener('pagehide', stats.save)
    onCleanup(() => {
      document.removeEventListener('visibilitychange', saveIfHidden)
      window.removeEventListener('pagehide', stats.save)
    })
    return (
      <>
        <nav aria-label={t('Dive log sections')}>
          <Button
            variant="ghost"
            aria-controls="log-finds"
            aria-pressed={!statsOpen()}
            onClick={() => select(false)}
          >
            {t('Finds')}
          </Button>
          <Button
            variant="ghost"
            aria-controls="log-stats"
            aria-pressed={statsOpen()}
            onClick={() => select(true)}
          >
            {t('Stats')}
          </Button>
        </nav>
        <div
          class="log-body"
          ref={(node) => {
            body = node
          }}
        >
          <section id="log-finds" hidden={statsOpen()}>
            <div class="journal-counts">
              <strong>
                {t('Total')} <output id="journal-total">{count()}</output>
              </strong>
              <strong>
                {t('Wildlife')}{' '}
                <output id="journal-wildlife">
                  {animals()} / {speciesIds.length}
                </output>
              </strong>
            </div>
            <p>
              {entries().length
                ? t(
                    'Start a new dive above a find or near its entrance. Wildlife pins mark past sightings. Select a photo to enlarge or save it.',
                  )
                : t(
                    'Follow a mooring line down or frame an animal in the camera to log your first find.',
                  )}
            </p>
            <Show when={!photosAvailable()}>
              <p>
                {t('Photo storage is unavailable. New photos will last until you close this tab.')}
              </p>
            </Show>
            <ul>
              <For each={entries()}>
                {(id) => <DiscoveryRow id={id} photo={photos().get(id)} revisit={revisit} />}
              </For>
            </ul>
          </section>
          <section id="log-stats" hidden={!statsOpen()}>
            <DiveStats stats={summary()} animals={animals()} discoveries={entries().length} />
          </section>
        </div>
      </>
    )
  }
  render(Journal, document.getElementById('journal-content')!)
  render(() => <>{count()}</>, document.getElementById('finds')!)
  return {
    refresh() {
      setEntries([...found].reverse())
    },
    save: stats.save,
    end: () => stats.end(),
    show() {
      setSummary(statsSnapshot(stats))
      setPhotos(new Map(album.previews))
      setPhotosAvailable(album.persistent)
      scene.showModal()
      body.scrollTop = 0
    },
    begin() {
      sights.length = 0
      stats.begin(sim)
      album.begin()
    },
    needsSight(id: Discovery) {
      return album.eligible(id, sim.time)
    },
    sight(id: Discovery, distance: number, offset = 0) {
      sights.push({ id, distance, offset })
    },
    frame(manual: boolean) {
      stats.sample(sim)
      if (sights.length) album.capture(sim.time, sim.depth, sim.velocity.length(), sights, manual)
      sights.length = 0
    },
  }
}
