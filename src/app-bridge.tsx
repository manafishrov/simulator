// Supply the browser equivalents of the desktop services used by the app's
// Solid components. Changes flow through the simulator's regular profile save.
import type { JSX } from 'solid-js'
import { createStore } from 'solid-js/store'
import { connectedPads, controlDefaults, type Controls } from './input'
export * from './app/input/touch'

export const hasTouchScreen = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
export const getActiveGamepad = (id: string | null) => connectedPads().find(p => p.id === id) ?? null
export const logError = (error: unknown) => console.error(error)
export const TouchControlsSize = { small: 'small', medium: 'medium', large: 'large' } as const
export type TouchControlsConfig = Controls['touchControls']
export type TouchControlsSize = TouchControlsConfig['size']

export const [configStore, updateConfig] = createStore({
  touchControls: controlDefaults().touchControls,
  selectedGamepadId: null as string | null,
})
let commit: (value: TouchControlsConfig) => void
export function bindTouchSettings(profile: Controls, save: () => void) {
  commit = value => {
    profile.touchControls = { ...value }
    save()
  }
}
export async function setConfig(value: { touchControls: TouchControlsConfig }) {
  commit(value.touchControls)
}
export function SettingAnchor(props: { id: string; children: JSX.Element }) {
  return <div data-setting-id={props.id}>{props.children}</div>
}
