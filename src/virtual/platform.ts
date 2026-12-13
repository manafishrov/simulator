export const hasTouchScreen =
  (globalThis.navigator?.maxTouchPoints ?? 0) > 0 ||
  Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches)
export const isMobile = Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches)
export const isUpdaterEnabled = false
export const logInfo = console.info
export const logError = console.error
export const logWarn = console.warn
export async function openUrl(url: string) {
  if (new URL(url).protocol === 'https:') window.open(url, '_blank', 'noopener,noreferrer')
}
