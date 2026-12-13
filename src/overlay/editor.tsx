import { lazy, Suspense } from 'solid-js'
import * as m from '@/paraglide/messages'

const LayoutEditor = lazy(async () => ({
  default: (await import('@/features/settings/overlay/OverlayLayoutEditor')).OverlayLayoutEditor,
}))

export function OverlayEditor() {
  return (
    <Suspense fallback={<progress class="w-full" aria-label={m.overlay_layout_canvas_label()} />}>
      <LayoutEditor />
    </Suspense>
  )
}
