import { ThemeProvider, useTheme, type Theme } from '@manafishrov/ui'
import { createEffect, getOwner, untrack, type Owner } from 'solid-js'
import { render } from 'solid-js/web'
import { themePreview } from '@/features/theme/apply'
import { activeTheme, selectTheme } from '@/features/theme/store'
import { BUILT_IN_THEMES } from '@/features/theme/themes'
import { ThemeRuntime } from '@/features/theme/ThemeRuntime'
import type { Profile } from '../profile'
import '../../.cockpit/features/theme/themeEditor.css'

// Settings mount only while the dialog is open. Attach that Solid root to the
// persistent provider so its colour scheme and editor also affect the cockpit.
export let themeOwner: Owner | null = null
let applyImport: ((appearance: Profile['appearance']) => void) | undefined
export function importThemeSelection(appearance: Profile['appearance']) {
  applyImport?.(appearance)
}

function themeId(label: string) {
  return BUILT_IN_THEMES.find((theme) => theme.label === label)?.id ?? 'manafish'
}

function mode(value: string): Theme {
  return value === 'light' || value === 'system' ? value : 'dark'
}

export function mountTheme(profile: Profile, save: () => void) {
  const hud = document.getElementById('hud')!
  const host = document.createElement('div')
  hud.append(host)

  function Runtime() {
    themeOwner = getOwner()
    const { theme, setTheme, resolvedTheme } = useTheme()
    applyImport = (value) => {
      setTheme(mode(value.mode))
      selectTheme(themeId(value.theme))
    }
    // Migrate single-palette profiles once. From then on the app stores a
    // palette for each mode and owns custom theme files independently.
    try {
      if (
        !localStorage.getItem('manafish:theme-selection:v1') &&
        profile.appearance.theme !== 'Manafish'
      )
        selectTheme(themeId(profile.appearance.theme))
    } catch {
      // An unavailable browser store still permits the standard theme.
    }
    createEffect(() => {
      const resolved = resolvedTheme()
      const chosen = activeTheme(resolved)
      const saved = BUILT_IN_THEMES.find((item) => item.id === chosen.id)?.label ?? 'Manafish'
      const visible = themePreview()?.appearance ?? resolved
      hud.dataset.mode = visible
      hud.dataset.theme = chosen.label
      hud.style.colorScheme = visible
      if (profile.appearance.mode !== theme() || profile.appearance.theme !== saved) {
        profile.appearance = { mode: theme(), theme: saved }
        untrack(save)
      }
    })
    return <ThemeRuntime />
  }
  return render(
    () => (
      <ThemeProvider storageKey="manafish.simulator.mode" theme={mode(profile.appearance.mode)}>
        <Runtime />
      </ThemeProvider>
    ),
    host,
  )
}
