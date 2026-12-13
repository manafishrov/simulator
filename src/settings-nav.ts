import {
  Archive,
  Table,
  SlidersHorizontal,
  Box,
  Camera,
  Compass,
  createElement,
  Focus,
  Gamepad2,
  Gauge,
  LayoutDashboard,
  Palette,
  Settings,
} from 'lucide'
import { actions, labels } from './input'
import { button, element } from './fields'

const pages = {
  'CSV logging': [Table, 'Download and manage CSV files recorded on this simulated ROV.'],
  General: [Settings, 'Adjust rendering, water current and simulator shortcuts.'],
  Appearance: [Palette, 'Choose a theme and colour mode for the app and instruments.'],
  Controls: [
    Gamepad2,
    'Choose how you pilot the ROV. Every input works at once, so you can switch between them mid-dive.',
  ],
  'Object Detection': [
    Focus,
    'Track visible schools of fish in the camera feed. The simulator uses scene geometry.',
  ],
  Calibration: [SlidersHorizontal, 'Calibrate the thrusters of the ROV.'],
  Regulator: [
    Compass,
    'PID-regulator settings for Manafish, responsible for auto-stabilization and depth hold.',
  ],
  Camera: [Camera, 'Adjust the image from the pilot camera. Photos and recordings use the same settings.'],
  View: [LayoutDashboard, "Arrange this ROV's camera view and choose the instruments you want to see."],
  Model: [Box, 'Match the 3D model to how this ROV was printed.'],
  Power: [Gauge, 'Configure your Manafish power and battery settings.'],
  System: [Archive, 'Configure the ROV name, depth sensor and input smoothing.'],
} as const
type Page = keyof typeof pages
export type Tab = Page | 'Touch' | 'Controller' | 'Keyboard'
const groups: Record<string, Page[]> = {
  Application: ['General', 'Appearance', 'Controls', 'Object Detection'],
  Vehicle: ['System', 'Calibration', 'Regulator', 'Camera', 'View', 'Model', 'Power'],
  Automation: ['CSV logging'],
}
const terms: Partial<Record<Page, string>> = {
  'CSV logging': 'blackbox telemetry export record',
  General: 'simulation current rendering graphics light tether weather dive conditions night squall sound',
  Appearance: 'theme dark light system',
  Calibration: 'thruster allocation spin pin identifier test motor nullspace deadzone avoidance action',
  Regulator: 'kp ki kd pitch yaw roll depth rate direction coefficients surge sway heave fpv pid',
  Camera:
    'resolution crop fov framerate bitrate brightness contrast saturation exposure sharpness flip rotation',
  View: 'overlay layout instruments widgets piloting viewing',
  Power: 'battery voltage thrusters regulator actions maximum',
  Model: 'propeller accents body thruster holders colour filament material',
  System: 'backup import export json fluid type smoothing factor name saltwater freshwater',
}
export function createNav(dialog: HTMLDialogElement, open: (tab: Tab) => void, vehicle: () => string) {
  const nav = dialog.querySelector('nav')!
  const search = dialog.querySelector<HTMLInputElement>('[type=search]')!
  const aside = dialog.querySelector('aside')!
  const heading = dialog.querySelector('h1')!
  const tabs = dialog.querySelector<HTMLElement>('#control-tabs')!
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
  const controls: Tab[] = touch ? ['Touch', 'Controller', 'Keyboard'] : ['Controller', 'Keyboard']
  let last: Tab = touch ? 'Touch' : 'Controller'
  let current: Page = 'General'
  function draw() {
    nav.replaceChildren()
    const query = search.value.trim().toLowerCase()
    function link(page: Page, label: string, tab: Tab = page, action?: string) {
      const item = button('', () => {
        open(tab)
        const target = action && dialog.querySelector<HTMLElement>('[data-bind="' + action + '"]')
        if (target) {
          target.scrollIntoView({ block: 'center' })
          target.focus({ preventScroll: true })
        } else heading.focus({ preventScroll: true })
      })
      item.className = 'settings-nav-item'
      item.title = label
      item.setAttribute('aria-label', label)
      if (page === current && !query) item.setAttribute('aria-current', 'page')
      item.append(createElement(pages[page][0], { 'aria-hidden': 'true' }), element('span', label))
      return item
    }
    for (const [title, items] of Object.entries(groups)) {
      const group = element('section')
      group.className = 'settings-nav-group'
      if (!query) group.append(element('h2', title === 'Vehicle' ? vehicle() || title : title))
      for (const page of items) {
        if (!query || (page + ' ' + (terms[page] ?? '')).toLowerCase().includes(query))
          group.append(link(page, page))
      }
      if (query && title === 'Application')
        for (const tab of controls) {
          if (
            (
              tab +
              (tab === 'Controller'
                ? ' gamepad joystick'
                : tab === 'Touch'
                  ? ' swap sides size sticks'
                  : ' keys')
            )
              .toLowerCase()
              .includes(query)
          ) {
            group.append(link('Controls', tab, tab))
          }
          if (tab !== 'Touch')
            for (const action of actions) {
              if (labels[action].toLowerCase().includes(query))
                group.append(link('Controls', tab + ' › ' + labels[action], tab, action))
            }
        }
      if (group.childElementCount) nav.append(group)
    }
    if (!nav.childElementCount) nav.append(element('p', 'No settings found'))
  }
  search.oninput = draw
  search.onkeydown = (e) => {
    if (e.key === 'Enter') nav.querySelector('button')?.click()
    if (e.key === 'Escape' && (search.value || aside.classList.contains('expanded'))) {
      e.preventDefault()
      aside.classList.remove('expanded')
      search.value = ''
      draw()
    }
  }
  dialog.querySelector<HTMLElement>('.settings-search-button')!.onclick = () => {
    aside.classList.toggle('expanded')
    if (aside.classList.contains('expanded')) search.focus()
  }
  return (tab: Tab) => {
    if (tab === 'Controls') tab = last
    if (tab === 'Keyboard' || tab === 'Controller' || tab === 'Touch') {
      current = 'Controls'
      last = tab
    } else current = tab
    search.value = ''
    aside.classList.remove('expanded')
    draw()
    heading.textContent = current
    dialog.querySelector('#page-description')!.textContent = pages[current][1]
    tabs.hidden = current !== 'Controls'
    tabs.replaceChildren(
      ...controls.map((name) => {
        const item = button(name, () => open(name))
        item.setAttribute('aria-pressed', String(name === tab))
        return item
      }),
    )
    return tab
  }
}
