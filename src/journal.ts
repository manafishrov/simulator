import {
  BadgeCheck,
  Check,
  ChevronRight,
  Download,
  Expand,
  Shrink,
  createElement,
  type IconNode,
} from 'lucide'
import { references, type Discovery } from './atlas'
import { placeLink, total } from './discoveries'
import type { Simulation } from './physics'
import { createTraining, expeditions, skills, type Expedition, type Sight } from './training'
import { createAlbum } from './trainingPhotos'
import { speciesIds } from './wildlife'
import './training.css'

const icon = (node: IconNode) => createElement(node, { 'aria-hidden': 'true' }).outerHTML
const duration = (value: number) => {
  const m = Math.floor(value / 60)
  return String(m) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
}

export function createJournal(
  found: Set<Discovery>,
  sim: Simulation,
  canvas: HTMLCanvasElement,
  notify: (message: string) => void,
) {
  const scene = document.querySelector<HTMLDialogElement>('#journal')!
  const counts = scene.querySelector<HTMLElement>('.journal-counts')!
  const help = scene.querySelector('p')!
  const finds = scene.querySelector('ul')!
  const pilot = createTraining(notify)
  const sights: Sight[] = []
  const album = createAlbum(found, canvas, () => {
    if (scene.open && !log.hidden) showFinds()
  })
  const tabs = document.createElement('nav')
  tabs.setAttribute('aria-label', 'Dive log sections')
  const body = document.createElement('div')
  body.className = 'log-body'
  const log = document.createElement('section'),
    missions = document.createElement('section'),
    records = document.createElement('section')
  log.append(counts, help, finds)
  body.append(log, missions, records)
  scene.append(tabs, body)
  const panels = [log, missions, records]
  const names = ['Finds', 'Expeditions', 'Records']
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
    if (index === 1) showMissions()
    if (index === 2) showRecords()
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
      ? 'The log keeps your best camera view of each find. Select a photo to enlarge or save it.'
      : 'Follow a mooring line down or frame an animal in the camera to log your first find.'
    if (!album.persistent)
      help.textContent += ' Photo storage is unavailable. New photos will last until you close this tab.'
    if (!found.size) {
      finds.innerHTML =
        '<li><button class="log-start">Choose an expedition ' + icon(ChevronRight) + '</button></li>'
      finds.querySelector('button')!.onclick = () => {
        select(1)
        buttons[1].focus()
      }
      return
    }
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
        return `<li class="logged">${preview}<div><strong>${name}</strong><p>${description}</p>${placeLink(id)}${link}</div></li>`
      })
      .join('')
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

  function showMissions() {
    const { active, records } = pilot
    const instruction = pilot.instruction(sim)
    missions.innerHTML = `<p>Use the camera shutter to document your work. Pause to check your course and progress. Each expedition must be completed in one dive.</p>
      <ul>${(Object.keys(expeditions) as Expedition[])
        .map((id) => {
          const [name, brief] = expeditions[id]
          const running = active === id
          const done = records.completed.includes(id)
          const status = done ? '<span class="log-earned">' + icon(Check) + ' Complete</span>' : ''
          return `<li class="${running ? 'log-running' : ''}"><div><strong>${name}</strong>${status}<p>${brief}</p>
        ${running ? `<output aria-live="polite">${instruction}</output>` : ''}</div>
        ${!active || running ? `<button data-mission="${id}" aria-label="${running ? 'End' : 'Start'} ${name}">${running ? 'End' : done ? 'Repeat' : 'Start'}</button>` : ''}</li>`
        })
        .join('')}</ul>`
    for (const button of missions.querySelectorAll<HTMLButtonElement>('button')) {
      button.onclick = () => {
        const id = button.dataset.mission as Expedition
        pilot.select(active === id ? undefined : id)
        showMissions()
        missions.querySelector<HTMLButtonElement>('[data-mission="' + id + '"]')!.focus()
      }
    }
  }

  function showRecords() {
    const stats = pilot.records
    const distance =
      stats.metres >= 1000 ? (stats.metres / 1000).toFixed(2) + ' km' : Math.round(stats.metres) + ' m'
    const achievements = Object.entries(skills) as [keyof typeof skills, readonly [string, string]][]
    records.innerHTML = `<dl>
      <div><dt>Dives</dt><dd>${stats.dives}</dd></div>
      <div><dt>Deepest dive</dt><dd>${stats.deepest.toFixed(1)} m</dd></div>
      <div><dt>Longest dive</dt><dd>${duration(stats.longest)}</dd></div>
      <div><dt>Total distance</dt><dd>${distance}</dd></div>
      <div><dt>Rarest local sighting</dt><dd>${stats.rarest ? references[stats.rarest][0] : '—'}</dd></div>
    </dl>
    ${pilot.persistent ? '' : '<p>Storage is unavailable. New records will last until you close this tab.</p>'}
    <h3>Pilot achievements <output>${stats.skills.length} / ${achievements.length}</output></h3>
    <p>Practise station keeping and level transects at least 3 m deep and half a metre clear of the bottom.</p>
    <ul>${achievements
      .map(([id, [name, description]]) => {
        const earned = stats.skills.includes(id)
        const progress = pilot.progress(id, sim)
        return `<li class="${earned ? 'log-earned' : ''}">${icon(BadgeCheck)}<div><strong>${name}</strong>
        ${earned ? '<span class="log-earned">Earned</span>' : ''}<p>${description}</p>${progress ? '<output>' + progress + '</output>' : ''}</div></li>`
      })
      .join('')}</ul>`
  }
  refresh()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pilot.save()
  })
  window.addEventListener('pagehide', pilot.save)
  return {
    refresh,
    save: pilot.save,
    end: pilot.end,
    show() {
      select(section)
      scene.showModal()
    },
    begin() {
      sights.length = 0
      pilot.begin(sim)
      album.begin()
    },
    needsSight(id: Discovery) {
      return album.eligible(id, sim.time)
    },
    sight(id: Discovery, distance: number, offset = 0) {
      sights.push({ id, distance, offset })
    },
    frame(manual: boolean, inside?: Discovery) {
      pilot.sample(sim, sights, manual, inside)
      if (sights.length) album.capture(sim.time, sim.depth, sim.velocity.length(), sights, manual)
      sights.length = 0
    },
  }
}
