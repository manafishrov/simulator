import { ArrowDownToLine, Download, Expand, Shrink, createElement, type IconNode } from 'lucide'
import { references, type Discovery } from './atlas'
import { placeLink, total } from './discoveries'
import type { Simulation } from './physics'
import { createStats } from './stats'
import { createAlbum, type Sight } from './album'
import { speciesIds } from './wildlife'
import './journal.css'

const icon = (node: IconNode) => createElement(node, { 'aria-hidden': 'true' }).outerHTML
const duration = (value: number) => {
  const m = Math.floor(value / 60)
  return String(m) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
}

export function createJournal(
  found: Set<Discovery>,
  sim: Simulation,
  canvas: HTMLCanvasElement,
  revisit: (id: Discovery) => void,
) {
  const scene = document.querySelector<HTMLDialogElement>('#journal')!
  const counts = scene.querySelector<HTMLElement>('.journal-counts')!
  const help = scene.querySelector('p')!
  const finds = scene.querySelector('ul')!
  const stats = createStats()
  const sights: Sight[] = []
  const album = createAlbum(found, canvas, () => {
    if (scene.open && !log.hidden) showFinds()
  })
  const tabs = document.createElement('nav')
  tabs.setAttribute('aria-label', 'Dive log sections')
  const body = document.createElement('div')
  body.className = 'log-body'
  const log = document.createElement('section'),
    summary = document.createElement('section')
  log.append(counts, help, finds)
  body.append(log, summary)
  scene.append(tabs, body)
  const panels = [log, summary]
  const names = ['Finds', 'Stats']
  const buttons = panels.map((panel, i) => {
    panel.id = 'log-' + names[i].toLowerCase()
    const button = document.createElement('button')
    button.textContent = names[i]
    button.setAttribute('aria-controls', panel.id)
    button.onclick = () => select(i)
    tabs.append(button)
    return button
  })
  let section = 0
  function select(index: number) {
    section = index
    for (const [i, panel] of panels.entries()) {
      panel.hidden = index !== i
      buttons[i].setAttribute('aria-pressed', String(i === index))
    }
    if (index === 0) showFinds()
    else showStats()
    body.scrollTop = 0
  }

  function refresh() {
    const count = found.size + ' / ' + total
    document.getElementById('finds')!.textContent = count
    scene.querySelector('#journal-total')!.textContent = count
    const sightings = speciesIds.filter((id) => found.has(id)).length
    scene.querySelector('#journal-wildlife')!.textContent = sightings + ' / ' + speciesIds.length
  }

  function showFinds() {
    help.textContent = found.size
      ? 'Start a new dive above a find or near its entrance. Wildlife pins mark past sightings. Select a photo to enlarge or save it.'
      : 'Follow a mooring line down or frame an animal in the camera to log your first find.'
    if (!album.persistent)
      help.textContent += ' Photo storage is unavailable. New photos will last until you close this tab.'
    finds.innerHTML = [...found]
      .reverse()
      .map((id) => {
        const [name, , description] = references[id]
        const photo = album.previews.get(id)
        const preview = photo
          ? `<button class="log-photo" aria-expanded="false" aria-label="Enlarge photo of ${name}">
        <img src="${photo.url}" alt="${name} seen from the ROV" loading="lazy">
        <span>${photo.depth.toFixed(1)} m ${icon(Expand)}</span>
      </button>`
          : ''
        const link = photo
          ? `<a href="${photo.url}" download="Manafish-${id}.jpg" class="log-download">${icon(Download)} Save photo</a>`
          : ''
        return `<li class="logged">${preview}<div><strong>${name}</strong><p>${description}</p>
          <div class="log-actions"><button class="revisit" data-find="${id}" aria-label="New dive here · ${name}">${icon(ArrowDownToLine)}New dive here</button>
          ${placeLink(id)}${link}</div></div></li>`
      })
      .join('')
    for (const button of finds.querySelectorAll<HTMLButtonElement>('button.revisit')) {
      button.onclick = () => revisit(button.dataset.find as Discovery)
    }
    for (const button of finds.querySelectorAll<HTMLButtonElement>('button.log-photo')) {
      button.onclick = () => {
        const row = button.closest('li')!
        const open = row.classList.toggle('enlarged')
        button.setAttribute('aria-expanded', String(open))
        button.setAttribute(
          'aria-label',
          (open ? 'Shrink' : 'Enlarge') + ' photo of ' + row.querySelector('strong')!.textContent,
        )
        button.querySelector('svg')!.outerHTML = icon(open ? Shrink : Expand)
        button.scrollIntoView({ block: 'nearest' })
      }
    }
  }

  function showStats() {
    const { totals, dive } = stats
    const distance = (m: number) => (m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m')
    const animals = speciesIds.filter((id) => found.has(id)).length
    summary.innerHTML = `
      ${
        stats.active || dive.seconds > 0
          ? `<h3>${stats.active ? 'This dive' : 'Last dive'}</h3>
      <dl>
        <div><dt>Dive time</dt><dd>${duration(dive.seconds)}</dd></div>
        <div><dt>Distance travelled</dt><dd>${distance(dive.metres)}</dd></div>
        <div><dt>Maximum depth</dt><dd>${dive.deepest.toFixed(1)} m</dd></div>
      </dl>`
          : ''
      }
      <h3>All dives</h3>
      <dl>
        <div><dt>Dives</dt><dd>${totals.dives}</dd></div>
        <div><dt>Total distance</dt><dd>${distance(totals.metres)}</dd></div>
        <div><dt>Deepest dive</dt><dd>${totals.deepest.toFixed(1)} m</dd></div>
        <div><dt>Longest dive</dt><dd>${duration(totals.longest)}</dd></div>
        <div><dt>Sites discovered</dt><dd>${found.size - animals} / ${total - speciesIds.length}</dd></div>
        <div><dt>Species seen</dt><dd>${animals} / ${speciesIds.length}</dd></div>
      </dl>
      ${stats.persistent ? '' : '<p>Storage is unavailable. New stats will last until you close this tab.</p>'}`
  }
  refresh()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stats.save()
  })
  window.addEventListener('pagehide', stats.save)
  return {
    refresh,
    save: stats.save,
    end: stats.end,
    show() {
      select(section)
      scene.showModal()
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
