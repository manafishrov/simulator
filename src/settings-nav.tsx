import { createMemo, createSignal, For, Show } from 'solid-js'
import { render } from 'solid-js/web'
import { getSettingsGroups, type SidebarItem } from '@/features/settings/settingsSections'
import { CAMERA, VIEW } from '@/features/settings/search/entries/camera'
import {
  CONTROLS,
  GAMEPAD_BINDINGS,
  KEYBOARD_BINDINGS,
} from '@/features/settings/search/entries/controls'
import { REGULATOR } from '@/features/settings/search/entries/regulator'
import { CALIBRATION, MODEL, POWER, SYSTEM } from '@/features/settings/search/entries/vehicle'
import { MatchRank, rankSearchResults } from '@/features/settings/search/matchSettings'
import { requestSettingReveal, useSettingReveal } from '@/features/settings/search/revealSetting'
import type { SettingEntry } from '@/features/settings/search/settingEntry'
import { setControlsTab } from '@/features/settings/input/controlsTab'
import * as m from '@/paraglide/messages'
import { t } from './i18n'

// Keep the app's ordering, names, icons and search index, exposing only the
// settings with a provider on the simulated ROV.
const pages = {
  '/settings': ['General', () => t('Adjust rendering, water current and simulator shortcuts.')],
  '/settings/appearance': ['Appearance', m.appearance_page_description],
  '/settings/controls': ['Controls', m.controls_page_description],
  '/settings/detection': [
    'Object Detection',
    () => t('Track visible schools of fish in the camera feed. The simulator uses scene geometry.'),
  ],
  '/settings/rov/system': ['System', m.general_rov_settings_page_description],
  '/settings/rov/calibration': ['Calibration', m.calibration_page_description],
  '/settings/rov/regulator': ['Regulator', m.regulator_page_description],
  '/settings/rov/camera': ['Camera', m.camera_settings_page_description],
  '/settings/rov/view': ['View', m.view_page_description],
  '/settings/rov/model': ['Model', m.model_page_description],
  '/settings/rov/power': ['Power', m.power_page_description],
  '/settings/rov/csv-logging': ['CSV logging', m.custom_action_scripts_csv_description],
} as const
type Path = keyof typeof pages
export type Tab = (typeof pages)[Path][0]
type Page = SidebarItem & { to: Path }
const supported = (item: SidebarItem): item is Page => Object.hasOwn(pages, item.to)

const entries: SettingEntry[] = [
  ...CONTROLS.filter((entry) => !entry.id.endsWith('.customActions')),
  ...GAMEPAD_BINDINGS,
  ...KEYBOARD_BINDINGS,
  ...SYSTEM,
  ...CALIBRATION,
  ...REGULATOR,
  ...CAMERA,
  ...VIEW,
  ...MODEL,
  ...POWER,
  { to: '/settings/appearance', id: 'appearance.language', label: () => t('Language') },
  {
    to: '/settings/appearance',
    id: 'appearance.colorScheme',
    label: m.theme_color_scheme_title,
    terms: [m.theme_mode_system_label, m.theme_mode_light_label, m.theme_mode_dark_label],
  },
  {
    to: '/settings/appearance',
    id: 'appearance.theme',
    label: m.theme_library_title,
    terms: [m.theme_import, m.theme_create],
  },
  { to: '/settings/detection', id: 'detection.enabled', label: m.detection_enabled_title },
  { to: '/settings/detection', id: 'detection.confidence', label: m.detection_confidence_title },
  { to: '/settings/detection', id: 'detection.showLabels', label: m.detection_show_labels_title },
  {
    to: '/settings/detection',
    id: 'detection.showTrackIds',
    label: m.detection_show_track_ids_title,
  },
  { to: '/settings/rov/csv-logging', id: 'csv.logging', label: () => t('Blackbox logging') },
]

function matches(query: string, items: Page[]) {
  const choices = items.flatMap((page) => {
    const [tab, description] = pages[page.to]
    const terms =
      tab === 'General'
        ? t('weather current graphics lights sound rendering tether')
        : (page.searchTerms?.() ?? '')
    const main = {
      page,
      label: page.label(),
      context: '',
      description: description(),
      terms,
      entry: null as SettingEntry | null,
    }
    return [
      main,
      ...entries
        .filter((item) => item.to === page.to && item.available !== false)
        .map((entry) => ({
          page,
          entry,
          label: entry.label(),
          context: [page.label(), entry.group?.()].filter(Boolean).join(' › '),
          description: entry.description?.() ?? '',
          terms: entry.terms?.map((term) => term()).join(' ') ?? '',
        })),
    ]
  })
  return rankSearchResults(query, choices, (item) => item)
}

export function createNav(dialog: HTMLDialogElement, open: (tab: Tab) => void) {
  const nav = dialog.querySelector('nav')!
  const search = dialog.querySelector<HTMLInputElement>('[type=search]')!
  const aside = dialog.querySelector('aside')!
  const heading = dialog.querySelector('h1')!
  const [query, setQuery] = createSignal('')
  const [active, setActive] = createSignal(0)
  const [current, setCurrent] = createSignal<Tab>('General')

  function choose(page: Page, entry?: SettingEntry | null) {
    if (entry?.tab) setControlsTab(entry.tab)
    open(pages[page.to][0])
    if (entry) requestSettingReveal(entry)
    else heading.focus({ preventScroll: true })
  }
  function clear() {
    aside.classList.remove('expanded')
    search.value = ''
    setQuery('')
  }

  search.oninput = () => {
    setActive(0)
    setQuery(search.value.trim())
  }
  search.onkeydown = (e) => {
    if (e.key === 'Escape' && (search.value || aside.classList.contains('expanded'))) {
      e.preventDefault()
      clear()
      return
    }
    if (!query()) return
    const buttons = nav.querySelectorAll<HTMLButtonElement>('button')
    if (e.key === 'Enter') {
      e.preventDefault()
      buttons[active()]?.click()
    } else if (buttons.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const index = (active() + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
      setActive(index)
      buttons[index].scrollIntoView({ block: 'nearest' })
    }
  }
  dialog.querySelector<HTMLElement>('.settings-search-button')!.onclick = () => {
    if (aside.classList.contains('expanded')) clear()
    else {
      aside.classList.add('expanded')
      search.focus()
    }
  }

  function Navigation() {
    const groups = createMemo(() =>
      getSettingsGroups()
        .map((group) => ({
          title: group.title,
          items: group.items.filter(supported),
        }))
        .filter((group) => group.items.length),
    )
    const results = createMemo(() =>
      query()
        ? matches(
            query(),
            groups().flatMap((group) => group.items),
          )
        : [],
    )
    useSettingReveal(() => dialog.querySelector<HTMLElement>('.settings-page')!)
    return (
      <Show
        when={query()}
        fallback={
          <For each={groups()}>
            {(group) => (
              <section class="settings-nav-group">
                <h2>{group.title}</h2>
                <For each={group.items}>
                  {(page) => (
                    <button
                      type="button"
                      class="settings-nav-item"
                      title={page.label()}
                      aria-label={page.label()}
                      aria-current={current() === pages[page.to][0] ? 'page' : undefined}
                      onClick={() => choose(page)}
                    >
                      <page.Icon aria-hidden="true" />
                      <span>{page.label()}</span>
                    </button>
                  )}
                </For>
              </section>
            )}
          </For>
        }
      >
        <div role="listbox" aria-label={m.settings_search_results_label()}>
          <For
            each={results()}
            fallback={<p class="px-2 text-sm text-muted-foreground">{t('No settings found')}</p>}
          >
            {({ item, rank }, index) => (
              <button
                type="button"
                role="option"
                class="settings-result"
                aria-selected={index() === active()}
                onPointerMove={() => setActive(index())}
                onClick={() => choose(item.page, item.entry)}
              >
                <item.page.Icon aria-hidden="true" />
                <span class="settings-result-text">
                  <span>{item.label}</span>
                  <span class="settings-result-context">{item.context}</span>
                  <Show when={rank === MatchRank.description}>
                    <span class="settings-result-snippet">{item.description}</span>
                  </Show>
                </span>
              </button>
            )}
          </For>
        </div>
      </Show>
    )
  }
  render(Navigation, nav)
  return (tab: Tab) => {
    const page = getSettingsGroups()
      .flatMap((group) => group.items)
      .filter(supported)
      .find((item) => pages[item.to][0] === tab)!
    setCurrent(tab)
    clear()
    heading.textContent = page.label()
    dialog.querySelector('#page-description')!.textContent = pages[page.to][1]()
  }
}
