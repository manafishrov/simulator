import { nb as home } from './home/nb'
import { nb as settings } from './settings/nb'
import { nb as cockpit } from './nb'

type Locale = 'en-gb' | 'nb'
const storageKey = 'manafish.simulator.language'
function readLanguage(): Locale {
  try {
    return globalThis.localStorage?.getItem(storageKey) === 'nb' ? 'nb' : 'en-gb'
  } catch {
    return 'en-gb'
  }
}
const language = readLanguage()
const translations: Record<string, string> = { ...cockpit, ...home, ...settings }
export const locale = () => language
export function setLocale(next: Locale) {
  if (next === language) return
  try {
    localStorage.setItem(storageKey, next)
  } catch {
    const status = document.getElementById('save-status')
    if (status) status.textContent = t('Browser storage is required to change the language.')
    return
  }
  location.reload()
}
export function t(source: string, values?: Record<string, string | number>): string {
  const text =
    language === 'nb' && Object.hasOwn(translations, source) ? translations[source] : source
  return values
    ? text.replace(/\{(\w+)\}/g, (placeholder, key) => String(values[key] ?? placeholder))
    : text
}
