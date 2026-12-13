import { render } from 'solid-js/web'
import { createTouchAxes } from './app/input/touch'
import { TouchControls } from './app/features/touchControls'
import { lazy } from 'solid-js'
import { getActiveGamepad, updateConfig } from './app-bridge'
import type { Controls } from './input'

export function mountSticks(host: HTMLElement) {
  const axes = createTouchAxes()
  render(() => <TouchControls axes={axes} />, host)
  return axes
}

export function refreshSticks(root: HTMLElement, profile: Controls) {
  const { touchControls, selectedGamepadId } = profile
  updateConfig({ touchControls: { ...touchControls }, selectedGamepadId })
  const visible = touchControls.enabled && !(touchControls.hideWithGamepad && getActiveGamepad(selectedGamepadId))
  if (!visible && root.hasAttribute('data-touch')) window.dispatchEvent(new Event('cockpit-geometry-change'))
  root.toggleAttribute('data-touch', visible)
  root.classList.toggle('cockpit--sticks', visible)
  root.dataset.touchSize = touchControls.size
}

const TouchSettings = lazy(async () => ({
  default: (await import('./app/features/settings/input/TouchSettings')).TouchSettings,
}))

export function mountTouchSettings(panel: HTMLElement) {
  const host = document.createElement('div')
  panel.append(host)
  return render(() => <TouchSettings />, host)
}
