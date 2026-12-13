import { button, element, field, number, row, select } from '../fields'
import type { Profile } from '../profile'
import {
  ANCHORS,
  attitudes,
  defaultOverlay,
  fits,
  isDiagram,
  piloting,
  sizes,
  type OverlayWidget,
} from './layout'

const caption = (s: string) => (s[0].toUpperCase() + s.slice(1)).replace(/([a-z])([A-Z0-9])/g, '$1 $2')

export function editOverlay(panel: HTMLElement, profile: Profile, save: () => void) {
  const snapshot = document.querySelector<HTMLCanvasElement>('#pilot-still')!
  let selected = ''
  const overlay = profile.overlay
  const message = element('p')
  message.setAttribute('role', 'status')
  function render() {
    const layout = overlay.layouts.find((l) => l.id === overlay.activeLayoutId)!
    const widgets = layout.widgets
    const widget = widgets.find((w) => w.id === selected) ?? widgets[0]
    selected = widget?.id ?? ''
    const commit = () => {
      save()
      render()
    }
    const original = defaultOverlay().layouts.find((l) => l.id === layout.id)
    const tabs = row(
      ...overlay.layouts.map((l) => {
        const tab = button(l.name, () => {
          overlay.activeLayoutId = l.id
          commit()
        })
        tab.setAttribute('aria-pressed', String(layout === l))
        return tab
      }),
    )
    tabs.classList.add('layout-tabs')
    const name = element('input')
    name.value = layout.name
    name.maxLength = 40
    name.onchange = () => {
      layout.name = name.value.trim() || layout.name
      name.value = layout.name
      tabs.querySelector('[aria-pressed=true]')!.textContent = layout.name
      save()
    }
    function copy() {
      const next = structuredClone(layout)
      next.id = crypto.randomUUID?.() ?? 'layout-' + Date.now()
      next.name = layout.name + ' copy'
      overlay.layouts.push(next)
      overlay.activeLayoutId = next.id
      commit()
    }
    const duplicate = button('+', copy)
    duplicate.title = 'Duplicate layout'
    duplicate.setAttribute('aria-label', duplicate.title)
    tabs.append(duplicate)
    const remove = button('Delete', () => {
      overlay.layouts.splice(overlay.layouts.indexOf(layout), 1)
      overlay.activeLayoutId = overlay.layouts[0].id
      commit()
    })
    remove.disabled = overlay.layouts.length === 1
    const grid = element('div')
    grid.className = 'layout-preview instrument-material'
    if (snapshot.width) {
      const picture = element('canvas')
      picture.width = snapshot.width
      picture.height = snapshot.height
      picture.getContext('2d')!.drawImage(snapshot, 0, 0)
      grid.append(picture)
    }
    function place(node: HTMLElement, w: OverlayWidget) {
      node.style.gridArea = `${w.row} / ${w.column} / span ${w.rowSpan} / span ${w.columnSpan}`
    }
    for (const w of widgets) {
      const cell = button('', () => {
        if (selected !== w.id) {
          selected = w.id
          render()
        }
      })
      const template = piloting.widgets.find((t) => t.type === w.type || (isDiagram(t) && isDiagram(w)))!
      const value = document
        .querySelector<HTMLElement>(
          `[data-overlay-grid] [data-template="${template.id}"] [data-widget-content]`,
        )!
        .cloneNode(true) as HTMLElement
      value.inert = true
      if (isDiagram(w)) {
        const face = value.querySelector<HTMLElement>('[data-style]')!
        face.dataset.style = w.type
        const model = face.querySelector('canvas')!
        model.className = 'model-sample'
      }
      value.removeAttribute('data-widget-content')
      value.className = 'widget-sample'
      value.style.width = w.columnSpan * 12 + 'px'
      value.style.height = w.rowSpan * 12 + 'px'
      value.style.setProperty(
        '--widget-text-scale',
        String([0.86, 1, 1.3][sizes(w).findIndex(([x, y]) => x === w.columnSpan && y === w.rowSpan)] ?? 1),
      )
      for (const node of value.querySelectorAll('[id]')) {
        if (node.id === 'recording') node.removeAttribute('hidden')
        if (node.id === 'duration' && !node.textContent) node.textContent = '00:00'
        if (node.id === 'classic-clip') {
          node.id = 'preview-clip-' + widgets.indexOf(w)
          value.querySelector('[clip-path]')!.setAttribute('clip-path', 'url(#' + node.id + ')')
        } else node.removeAttribute('id')
      }
      for (const inner of value.querySelectorAll('button')) {
        const replacement = element('span')
        replacement.className = inner.className
        replacement.append(...inner.childNodes)
        inner.replaceWith(replacement)
      }
      cell.append(value)
      cell.setAttribute('aria-label', caption(w.type))
      cell.onkeydown = (e) => {
        const delta: Record<string, number[]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault()
          widgets.splice(widgets.indexOf(w), 1)
          commit()
        } else if (delta[e.key]) {
          e.preventDefault()
          const [dx, dy] = delta[e.key]
          const moved = { ...w, column: w.column + dx, row: w.row + dy }
          if (!fits(layout, moved)) return
          Object.assign(w, moved)
          selected = w.id
          commit()
          panel
            .querySelector<HTMLElement>('.layout-preview [aria-pressed=true]')
            ?.focus({ preventScroll: true })
        }
      }
      cell.title = caption(w.type)
      cell.setAttribute('aria-pressed', String(w === widget))
      place(cell, w)
      cell.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) return
        cell.setPointerCapture(e.pointerId)
        const box = grid.getBoundingClientRect()
        let candidate = w
        cell.onpointermove = (event) => {
          candidate = {
            ...w,
            column: w.column + Math.round(((event.clientX - e.clientX) * 64) / box.width),
            row: w.row + Math.round(((event.clientY - e.clientY) * 48) / box.height),
          }
          const valid = fits(layout, candidate)
          cell.classList.toggle('blocked', !valid)
          place(cell, valid ? candidate : w)
        }
        cell.onpointerup = () => {
          selected = w.id
          if (fits(layout, candidate)) Object.assign(w, candidate)
          commit()
          panel
            .querySelector<HTMLElement>('.layout-preview [aria-pressed=true]')
            ?.focus({ preventScroll: true })
        }
        cell.onpointercancel = render
      }
      grid.append(cell)
    }
    const available = piloting.widgets
    const add = select(
      '',
      [['', 'Add instrument…'], ...available.map((w) => [w.id, caption(w.type)])],
      (id) => {
        const template = available.find((w) => w.id === id)
        if (!template) return
        const w = { ...template }
        for (let suffix = 2; widgets.some((item) => item.id === w.id); suffix++)
          w.id = template.id + '-' + suffix
        if (!fits(layout, w)) {
          search: for (let r = 1; r <= 48; r++)
            for (let c = 1; c <= 64; c++) {
              w.row = r
              w.column = c
              if (fits(layout, w)) break search
            }
        }
        if (!fits(layout, w)) {
          message.textContent = 'Make space for this instrument first.'
          return
        }
        widgets.push(w)
        selected = w.id
        commit()
      },
    )
    add.disabled = widgets.length >= Math.floor((64 * 48) / 9)
    add.setAttribute('aria-label', 'Add instrument')
    message.textContent = 'Drag instruments or move them with the arrow keys. Delete removes the selection.'
    panel.replaceChildren(tabs)
    if (!original) panel.append(row(field('Name', name), remove))
    panel.append(grid, message)
    if (original)
      panel.append(
        button('Reset layout', () => {
          Object.assign(layout, original)
          commit()
        }),
      )
    if (widget) {
      function modify(changes: Partial<OverlayWidget>) {
        const changed = { ...widget, ...changes }
        if (fits(layout, changed)) {
          Object.assign(widget, changed)
          commit()
        } else {
          render()
          message.textContent = 'That space is occupied or outside the image.'
        }
      }
      const options = sizes(widget)
      const index = options.findIndex(([x, y]) => x === widget.columnSpan && y === widget.rowSpan)
      const size = select(
        String(index),
        ['Small', 'Medium', 'Large'].map((s, i) => [String(i), s]),
        (v) => {
          const [columnSpan, rowSpan] = options[Number(v)]
          modify({
            columnSpan,
            rowSpan,
            column: Math.min(widget.column, 65 - columnSpan),
            row: Math.min(widget.row, 49 - rowSpan),
          })
        },
      )
      if (isDiagram(widget)) {
        const choices = attitudes.map((type, i) => [type, ['Scientific', 'Classic', '3D model'][i]])
        panel.append(
          field(
            'Attitude style',
            select(widget.type, choices, (type) => modify({ type })),
          ),
        )
      }
      const pick = select(
        selected,
        widgets.map((w) => [w.id, caption(w.type)]),
        (id) => {
          selected = id
          render()
        },
      )
      const anchor = select(
        widget.anchor,
        Object.keys(ANCHORS).map((a) => [a, caption(a)]),
        (v) => modify({ anchor: v as keyof typeof ANCHORS }),
      )
      panel.append(
        row(
          field('Instrument', pick),
          button('Remove', () => {
            widgets.splice(widgets.indexOf(widget), 1)
            commit()
          }),
        ),
        row(
          field(
            'Column',
            number(widget.column, 1, 64, (column) => modify({ column }), 1),
          ),
          field(
            'Row',
            number(widget.row, 1, 48, (row) => modify({ row }), 1),
          ),
          field('Size', size),
          field('Anchor', anchor),
        ),
      )
    }
    panel.append(add)
  }
  render()
}
