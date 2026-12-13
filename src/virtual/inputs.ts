import {
  createDirectionVectorLoop,
  createKeyboardTracker,
  createStateToggleLoop,
  releaseTouchAxes,
  type TouchAxes,
} from '@/input'
import { isTextEntryTarget } from '@/input/keyboard'
import { configStore } from '@/stores/config'
import { closeDesiredDepthPopup, desiredDepthPopupStore } from '@/stores/desiredDepthPopup'
import { isInputSuppressed } from '@/stores/inputState'
import { recordingStore } from '@/stores/recording'

type Shortcuts = Record<'pause' | 'help' | 'music' | 'light', () => void>

// Start and dispose the app's real keyboard tracker, 60 Hz vector sender and
// toggle loop together. Menus, launch, signal loss and hidden tabs own no input.
export function pilotInputs(root: HTMLElement, touchAxes: TouchAxes, shortcuts: Shortcuts) {
  let release: (() => void) | undefined
  let vector: readonly number[] = []
  const neutral = () => {
    releaseTouchAxes(touchAxes)
    window.dispatchEvent(new Event('cockpit-geometry-change'))
    vector = []
  }
  const stop = () => {
    if (!release) return
    release()
    release = undefined
    neutral()
    if (desiredDepthPopupStore.isOpen) void closeDesiredDepthPopup()
  }
  const toolbar = root.querySelector('#toolbar')!
  const sync = () => {
    if (
      document.hidden ||
      !document.hasFocus() ||
      root.hasAttribute('data-menu') ||
      toolbar.querySelector('[aria-expanded=true]')
    )
      return stop()
    if (release) return
    const keyboard = createKeyboardTracker()
    const { pressedKeys } = keyboard
    const directions = createDirectionVectorLoop(
      configStore,
      { pressedKeys, touchAxes },
      {
        async send(value) {
          vector = value
        },
        async deactivate() {
          vector = []
        },
      },
    )
    const actions = createStateToggleLoop(
      configStore,
      pressedKeys,
      () => recordingStore.isRecording,
      () => recordingStore.webrtcConnected,
    )
    const keydown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTextEntryTarget(event.target) ||
        isInputSuppressed()
      )
        return
      if (
        event.code === 'Space' &&
        event.target instanceof HTMLButtonElement &&
        event.target.matches(':focus-visible')
      ) {
        pressedKeys.delete(event.code)
        return
      }
      const assigned = Object.values(configStore.keyboard).some(
        (input) => input?.key === event.code,
      )
      const shortcut = (
        {
          Escape: shortcuts.pause,
          KeyM: shortcuts.music,
          KeyF: shortcuts.light,
          KeyH: shortcuts.help,
        } as Record<string, () => void>
      )[event.code]
      if (!assigned && !shortcut) return
      event.preventDefault()
      if (!assigned && !event.repeat) shortcut()
    }
    window.addEventListener('keydown', keydown)
    release = () => {
      window.removeEventListener('keydown', keydown)
      keyboard.cleanup()
      actions()
      directions()
    }
  }
  const observer = new MutationObserver(sync)
  observer.observe(root, { attributes: true, attributeFilter: ['data-menu'] })
  // Observe the app's trigger buttons, including popovers rendered into
  // portals. The depth editor owns its own suppression and gamepad controls.
  observer.observe(toolbar, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('resize', neutral)
  window.addEventListener('blur', stop)
  window.addEventListener('focus', sync)
  root.addEventListener(
    'click',
    (event) => {
      if (event.detail && event.target instanceof Element) event.target.closest('button')?.blur()
    },
    true,
  )
  return {
    stop,
    axes() {
      return !release || isInputSuppressed() ? [] : vector
    },
  }
}
