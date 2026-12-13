// @vitest-environment happy-dom
import { Vector3 } from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import { createLaunchMenu } from '../src/home/LaunchMenu'
import { createChart } from '../src/chart'
import { createJournal } from '../src/journal'
import type { Discovery } from '../src/atlas'

const element = (id: string) => document.getElementById(id)!
const key = (code: string) =>
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }),
  )

afterEach(() => document.body.replaceChildren())

test('the chart never offers an undiscovered site and clears the revisit target on each open', () => {
  document.body.innerHTML =
    '<button id="map"></button><dialog id="chart"><div id="chart-content"></div></dialog>'
  const found = new Set<Discovery>()
  const sim = {
    position: new Vector3(12, -6, 15),
    heading: 0,
    tether: [],
    tetherBends: 0,
    routedLine: 0,
  }
  const revisit = vi.fn()
  const track = createChart(sim, found, new Map(), revisit)
  const dialog = document.querySelector('dialog')!
  const select = document.querySelector('select')!
  element('map').click()
  expect(dialog.open).toBe(true)
  expect(select.disabled).toBe(true)
  expect(select.options.length).toBe(1)
  expect(element('chart-revisit').hidden).toBe(true)
  dialog.close()

  found.add('titanic')
  track.begin(sim.position)
  element('map').click()
  expect(select.disabled).toBe(false)
  expect([...select.options].map((o) => o.value)).toEqual(['', 'titanic'])
  select.value = 'titanic'
  select.dispatchEvent(new Event('change', { bubbles: true }))
  expect(document.querySelector('output')!.textContent).toContain('°')
  expect(element('chart-revisit').hidden).toBe(false)
  element('chart-revisit').click()
  expect(revisit).toHaveBeenCalledWith('titanic')
  dialog.close()
  element('map').click()
  expect(select.value).toBe('')
  expect(element('chart-revisit').hidden).toBe(true)
  expect(element('route').getAttribute('aria-pressed')).toBe('true')
})

test('the log updates live counts, preserves selected stats and offers only logged revisits', () => {
  document.body.innerHTML =
    '<output id="finds"></output><dialog id="journal"><div id="journal-content"></div></dialog>'
  const found = new Set<Discovery>()
  const revisit = vi.fn()
  const sim = { position: new Vector3(), time: 0, depth: 6, velocity: new Vector3() }
  const journal = createJournal(found, sim, document.createElement('canvas'), revisit)
  journal.begin()
  sim.time = 125
  journal.frame(false)
  found.add('seal')
  journal.refresh()
  journal.show()
  expect(element('finds').textContent).toMatch(/^1 \/ /)
  expect(element('journal-wildlife').textContent).toMatch(/^1 \/ /)
  const buttons = document.querySelectorAll<HTMLButtonElement>('#journal .revisit')
  expect(buttons.length).toBe(1)
  buttons[0].click()
  expect(revisit).toHaveBeenCalledWith('seal')
  document.querySelector<HTMLButtonElement>('[aria-controls="log-stats"]')!.click()
  expect(element('log-stats').hidden).toBe(false)
  expect(element('log-stats').textContent).toContain('2:05')
  document.querySelector('dialog')!.close()
  journal.end()
  journal.show()
  expect(element('log-stats').hidden).toBe(false)
  expect(element('log-stats').textContent).toContain('Last dive')
})

test('launch, paused dive, live hints and a lost vehicle have distinct actions', () => {
  document.body.innerHTML =
    '<aside id="pilot-clue" hidden></aside><nav id="extras"></nav><dialog id="options"></dialog>'
  const actions = {
    start: vi.fn(),
    resume: vi.fn(),
    swap: vi.fn(),
    resetClue: vi.fn(),
    preview: vi.fn(() => ({ course: '000°', text: 'Look up', turn: 10 })),
  }
  const menu = createLaunchMenu(actions)
  const deploy = document.querySelector<HTMLButtonElement>('#deploy')!
  key('Enter')
  expect(actions.start).not.toHaveBeenCalled()
  expect(deploy.disabled).toBe(true)
  menu.show({ phase: 'ready' })
  expect(deploy.disabled).toBe(false)
  element('hint').click()
  expect(menu.hints()).toBe(true)
  expect(actions.preview).not.toHaveBeenCalled()
  key('Enter')
  expect(actions.start).toHaveBeenCalledTimes(1)
  menu.show({ phase: 'rolling' })
  key('Enter')
  key('Escape')
  expect(actions.start).toHaveBeenCalledTimes(1)
  expect(actions.resume).not.toHaveBeenCalled()
  menu.show({ phase: 'pilot' })
  menu.guide({ course: '000°', text: 'Look up', turn: 10 })
  expect(element('pilot-clue').hidden).toBe(false)
  expect(element('pilot-clue').querySelector('i')!.style.getPropertyValue('rotate')).toBe('10deg')
  menu.show({ phase: 'paused', charge: 36, surface: false })
  expect(element('pilot-clue').hidden).toBe(true)
  expect(element('clue').textContent).toContain('Look up')
  expect(element('state').textContent).toContain('36%')
  expect(element('swap').hidden).toBe(true)
  expect(element('resume').hidden).toBe(false)
  const options = document.querySelector('dialog')!
  options.show()
  key('Escape')
  expect(actions.resume).not.toHaveBeenCalled()
  options.close()
  key('Escape')
  expect(actions.resume).toHaveBeenCalledOnce()
  menu.show({ phase: 'paused', charge: 36, surface: true })
  expect(element('swap').hidden).toBe(false)
  menu.show({
    phase: 'lost',
    report: { cause: 'battery', seconds: 68, finds: 1, depth: 21, distance: 80 },
  })
  expect(element('report').textContent).toContain('1:08 underwater · 80 m travelled · 1 new find')
  expect(element('resume').hidden).toBe(true)
  expect(element('clue').hidden).toBe(true)
  key('Escape')
  expect(actions.resume).toHaveBeenCalledOnce()
  key('Enter')
  expect(actions.start).toHaveBeenCalledTimes(2)
})
