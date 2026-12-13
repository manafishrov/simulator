import { createDefaultOverlayConfig } from '@/stores/overlayDefaults'
import type { OverlayLayout, OverlayWidget } from '@/stores/overlayTypes'
import * as m from '@/paraglide/messages'

export function defaultOverlay() {
  return createDefaultOverlayConfig({
    piloting: m.overlay_layout_piloting_name(),
    viewing: m.overlay_layout_viewing_name(),
  })
}

export const [piloting, viewing] = defaultOverlay().layouts

export function insideGrid(layout: OverlayLayout, widget: OverlayWidget) {
  const { column: x, row: y, columnSpan: w, rowSpan: h } = widget
  return (
    x >= 1 && y >= 1 && w > 0 && h > 0 && x + w <= layout.columns + 1 && y + h <= layout.rows + 1
  )
}

export function fits(layout: OverlayLayout, widget: OverlayWidget) {
  const { column: x, row: y, columnSpan: w, rowSpan: h } = widget
  return (
    insideGrid(layout, widget) &&
    !layout.widgets.some(
      (other) =>
        other.id !== widget.id &&
        other.column < x + w &&
        other.column + other.columnSpan > x &&
        other.row < y + h &&
        other.row + other.rowSpan > y,
    )
  )
}
