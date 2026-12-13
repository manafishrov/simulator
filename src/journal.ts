import { references, type Discovery } from './atlas'
import { placeLink, total } from './discoveries'
import { speciesIds } from './wildlife'

export function createJournal(found: Set<Discovery>) {
  const scene = document.querySelector<HTMLDialogElement>('#journal')!
  function refresh() {
    const count = found.size + ' / ' + total
    document.getElementById('finds')!.textContent = count
    scene.querySelector('#journal-total')!.textContent = count
    const sightings = speciesIds.filter((id) => found.has(id)).length
    scene.querySelector('#journal-wildlife')!.textContent = sightings + ' / ' + speciesIds.length
    scene.querySelector('ul')!.innerHTML = [...found]
      .reverse()
      .map((id) => {
        const [name, , description] = references[id]
        return `<li class="logged"><span>✓</span><div><b>${name}</b><p>${description}</p>${placeLink(id)}</div></li>`
      })
      .join('')
  }
  refresh()
  return { refresh, show: () => scene.showModal() }
}
