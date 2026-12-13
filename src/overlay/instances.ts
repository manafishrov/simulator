import { isDiagram, piloting, type OverlayWidget } from './layout'

// Keep one live source per instrument so shortcuts still work when the
// instrument is hidden. Extra placements share its readings and actions.
export function createInstances(grid: HTMLElement) {
  const sources = [...grid.querySelectorAll<HTMLElement>('.overlay-cell')]
  const placements = new Map<HTMLElement, OverlayWidget>()
  const additional: HTMLElement[] = []
  const mirrors: Array<() => void> = []
  function place(widgets: OverlayWidget[]) {
    for (const copy of additional) copy.remove()
    additional.length = mirrors.length = 0
    placements.clear()
    for (const cell of sources) cell.hidden = true
    for (const w of widgets) {
      const index = piloting.widgets.findIndex((t) => w.type === t.type || (isDiagram(t) && isDiagram(w)))
      const source = sources[index]
      let cell = source
      if (placements.has(source)) {
        cell = source.cloneNode(true) as HTMLElement
        delete cell.dataset.template
        additional.push(cell)
        grid.append(cell)
        for (const node of cell.querySelectorAll<HTMLElement>('[id]')) {
          const id = node.id
          const original = source.querySelector<HTMLElement>('#' + id)!
          node.removeAttribute('id')
          if (id === 'classic-clip') {
            node.id = 'clip-' + additional.length
            cell.querySelector('[clip-path]')!.setAttribute('clip-path', 'url(#' + node.id + ')')
          } else if (node instanceof HTMLButtonElement) {
            node.onclick = () => original.click()
            mirrors.push(() => {
              node.title = original.title
              node.ariaPressed = original.ariaPressed
              node.toggleAttribute('data-pressed', original.hasAttribute('data-pressed'))
            })
          } else if (id === 'recording') mirrors.push(() => (node.hidden = original.hidden))
          else if (id === 'battery-icon')
            mirrors.push(() => {
              if (node.innerHTML !== original.innerHTML) node.innerHTML = original.innerHTML
              node.closest<HTMLElement>('.measurement')!.dataset.critical =
                original.closest<HTMLElement>('.measurement')!.dataset.critical
            })
          else if (id === 'effort')
            mirrors.push(() => {
              node.style.cssText = original.style.cssText
              node.closest('[role=meter]')!.ariaValueNow = original.closest('[role=meter]')!.ariaValueNow
            })
          else if (['ladder', 'roll-pointer', 'horizon', 'desired', 'actual'].includes(id)) {
            mirrors.push(() => node.setAttribute('transform', original.getAttribute('transform') ?? ''))
          } else if (id !== 'attitude' && id !== 'attitude-model')
            mirrors.push(() => {
              if (node.textContent !== original.textContent) node.textContent = original.textContent
            })
        }
      }
      cell.dataset.widgetId = w.id
      if (isDiagram(w)) cell.querySelector<HTMLElement>('.overlay-surface')!.dataset.style = w.type
      placements.set(cell, w)
    }
  }
  return {
    place,
    placements,
    sync() {
      for (const mirror of mirrors) mirror()
    },
  }
}
