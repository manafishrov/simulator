import { Button } from '@manafishrov/ui/button'
import { Card, CardDescription, CardHeader, CardTitle, CardContent } from '@manafishrov/ui/card'
import { Field, FieldContent, FieldDescription } from '@manafishrov/ui/field'
import { Select } from '@manafishrov/ui/select'
import {
  Slider,
  SliderLabel,
  SliderValueText,
  SliderControl,
  SliderTrack,
  SliderRange,
  SliderThumb,
} from '@manafishrov/ui/slider'
import { Switch, SwitchControl, SwitchLabel, SwitchThumb } from '@manafishrov/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@manafishrov/ui/tabs'
import { P } from '@manafishrov/ui/typography'
import { createSignal, For, onCleanup, Show } from 'solid-js'
import {
  CONTROLS_TABS,
  controlsTab,
  setControlsTab,
  type ControlsTab,
} from '@/features/settings/input/controlsTab'
import { GamepadSettings } from '@/features/settings/input/gamepadSettings'
import { KeyboardSettings } from '@/features/settings/input/KeyboardSettings'
import { TouchSettings } from '@/features/settings/input/TouchSettings'
import { ThemeLibrary } from '@/features/theme/ThemeLibrary'
import { isMobile } from '@/lib/platform'
import * as m from '@/paraglide/messages'
import { configStore } from '@/stores/config'
import {
  MODEL_PARTS,
  resolveModelAppearance,
  setModelPartAppearance,
} from '@/stores/modelAppearance'
import { rovConfigStore } from '@/stores/rovConfig'
import { setRovConfig } from '@/tauri'
import { locale, setLocale, t } from './i18n'
import { connectedPads, keyboardDefaults, padDefaults } from './input'
import { defaults, parseProfile, type Profile } from './profile'
import { downloadText, openTextFile, saveTextFile } from './settings/files'
import { importThemeSelection } from './settings/theme'
import type { Telemetry } from './telemetry'

type SettingsProps = { profile: Profile; save: () => void }

const tabLabels: Record<ControlsTab, () => string> = {
  touch: m.controls_tab_touch,
  gamepad: m.controls_tab_gamepad,
  keyboard: m.controls_tab_keyboard,
}

export function Controls(props: SettingsProps) {
  const [pads, setPads] = createSignal(connectedPads())
  const updatePads = () => setPads(connectedPads())
  window.addEventListener('gamepadconnected', updatePads)
  window.addEventListener('gamepaddisconnected', updatePads)
  onCleanup(() => {
    window.removeEventListener('gamepadconnected', updatePads)
    window.removeEventListener('gamepaddisconnected', updatePads)
  })
  function applyPreset(standard: boolean) {
    const id = configStore.selectedGamepadId
    if (!id) return
    props.profile.gamepad[id] = padDefaults(standard)
    props.save()
  }
  return (
    <Tabs
      id="controls"
      value={controlsTab()}
      lazyMount
      unmountOnExit
      onValueChange={({ value }) => {
        const tab = CONTROLS_TABS.find((name) => name === value)
        if (tab) setControlsTab(tab)
      }}
    >
      <TabsList class="self-start">
        <For each={CONTROLS_TABS}>
          {(name) => <TabsTrigger value={name}>{tabLabels[name]()}</TabsTrigger>}
        </For>
      </TabsList>
      <TabsContent value="touch" class="mt-6">
        <P class="mb-6 text-muted-foreground">{m.touch_settings_description()}</P>
        <TouchSettings />
        <Button
          class="mt-6"
          variant="outline"
          onClick={() => {
            props.profile.touchControls = defaults(true).touchControls
            props.save()
          }}
        >
          {t('Reset touch controls')}
        </Button>
      </TabsContent>
      <TabsContent value="gamepad" class="mt-6">
        <P class="mb-6 text-muted-foreground">{m.gamepad_page_description()}</P>
        <GamepadSettings />
        <Show when={configStore.selectedGamepadId}>
          {(id) => (
            <div class="mt-6 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => applyPreset(false)}>
                {t('Clear bindings')}
              </Button>
              <Show when={pads().find((pad) => pad.id === id())?.mapping === 'standard'}>
                <Button variant="outline" onClick={() => applyPreset(true)}>
                  {t('Standard preset')}
                </Button>
              </Show>
            </div>
          )}
        </Show>
      </TabsContent>
      <TabsContent value="keyboard" class="mt-6">
        <P class="mb-6 text-muted-foreground">
          {isMobile ? m.keyboard_hardware_note() + ' ' : ''}
          {m.keyboard_page_description()}
        </P>
        <KeyboardSettings />
        <Button
          class="mt-6"
          variant="outline"
          onClick={() => {
            props.profile.keyboard = keyboardDefaults()
            props.save()
          }}
        >
          {t('Reset keyboard')}
        </Button>
      </TabsContent>
    </Tabs>
  )
}

export function Appearance() {
  const [selected, select] = createSignal(locale())
  return (
    <>
      <ThemeLibrary />
      <section data-setting-id="appearance.language" class="mt-8 flex flex-col gap-3">
        <h2>{t('Language')}</h2>
        <p class="text-sm text-muted-foreground">
          {t('Changing language reloads the simulator and ends the current dive.')}
        </p>
        <Select.Tabs
          class="w-fit"
          items={[
            { value: 'en-gb', label: 'English' },
            { value: 'nb', label: 'Norsk bokmål' },
          ]}
          value={selected()}
          onValueChange={(value) => {
            if (value === 'nb' || value === 'en-gb') select(value)
          }}
        />
        <Show when={selected() !== locale()}>
          <Button class="w-fit" onClick={() => setLocale(selected())}>
            {t('Apply language and reload')}
          </Button>
        </Show>
      </section>
    </>
  )
}

export function CustomColours() {
  const names = {
    body: m.model_part_body,
    accents: m.model_part_accents,
    thrusterHolders: m.model_part_thruster_holders,
    propellers: m.model_part_propellers,
  }
  const appearance = () => resolveModelAppearance(rovConfigStore.modelAppearance)
  return (
    <details class="mt-6 text-sm">
      <summary class="cursor-pointer font-medium">{t('Custom colours')}</summary>
      <div class="mt-3 flex flex-wrap gap-5">
        <For each={MODEL_PARTS}>
          {(part) => (
            <label class="flex items-center gap-2">
              {names[part]()}
              <input
                type="color"
                value={
                  appearance().parts[part].color === 'translucent'
                    ? '#ffffff'
                    : appearance().parts[part].color
                }
                onChange={(event) => {
                  void setRovConfig({
                    modelAppearance: setModelPartAppearance(appearance(), part, {
                      color: event.currentTarget.value,
                    }),
                  })
                }}
              />
            </label>
          )}
        </For>
      </div>
    </details>
  )
}

function Toggle(props: {
  label: string
  description?: string
  value: boolean
  change: (checked: boolean) => void
}) {
  return (
    <Field>
      <FieldContent>
        <Switch
          defaultChecked={props.value}
          onCheckedChange={(event) => props.change(event.checked)}
        >
          <SwitchControl>
            <SwitchThumb />
          </SwitchControl>
          <SwitchLabel>{props.label}</SwitchLabel>
        </Switch>
        <Show when={props.description}>
          <FieldDescription>{props.description}</FieldDescription>
        </Show>
      </FieldContent>
    </Field>
  )
}

export function Detection(props: SettingsProps) {
  const detection = props.profile.detection
  function option(
    key: 'enabled' | 'showLabels' | 'showTrackIds',
    label: string,
    description: string,
  ) {
    return (
      <div data-setting-id={'detection.' + key}>
        <Toggle
          label={label}
          description={description}
          value={detection[key]}
          change={(value) => {
            detection[key] = value
            props.save()
          }}
        />
      </div>
    )
  }
  return (
    <div class="space-y-8">
      {option('enabled', m.detection_enabled_title(), m.detection_enabled_description())}
      <Field data-setting-id="detection.confidence">
        <Slider
          class="max-w-sm"
          min={0}
          max={100}
          step={1}
          defaultValue={[Math.round(detection.confidenceThreshold * 100)]}
          onValueChange={(event) => {
            detection.confidenceThreshold = event.value[0] / 100
            props.save()
          }}
        >
          <div class="flex justify-between">
            <SliderLabel>{m.detection_confidence_title()}</SliderLabel>
            <SliderValueText class="after:content-['%']" />
          </div>
          <SliderControl>
            <SliderTrack>
              <SliderRange />
            </SliderTrack>
            <SliderThumb index={0} />
          </SliderControl>
        </Slider>
        <FieldDescription>
          {t('Confidence depends on how close the school is and how much of the frame it fills.')}
        </FieldDescription>
      </Field>
      {option('showLabels', m.detection_show_labels_title(), m.detection_show_labels_description())}
      {option(
        'showTrackIds',
        m.detection_show_track_ids_title(),
        m.detection_show_track_ids_description(),
      )}
    </div>
  )
}

export function CsvLogging(props: SettingsProps & { telemetry: Telemetry }) {
  const [files, setFiles] = createSignal([...props.telemetry.files])
  return (
    <div class="space-y-6">
      <div data-setting-id="csv.logging">
        <Toggle
          label={t('Blackbox logging')}
          value={props.profile.blackbox}
          description={t(
            'Record depth, attitude, power and thruster readings ten times per second. Download files before closing or reloading this tab.',
          )}
          change={(value) => {
            props.profile.blackbox = value
            props.save()
          }}
        />
      </div>
      <For each={files()} fallback={<P>{t('No CSV files yet.')}</P>}>
        {(file) => (
          <Card size="sm">
            <CardHeader>
              <CardTitle class="wrap-anywhere">{file.name}</CardTitle>
              <CardDescription>
                {t('{rows} rows · {columns} columns', {
                  rows: file.rows.length - 1,
                  columns: file.rows[0].split(',').length,
                })}
              </CardDescription>
            </CardHeader>
            <CardContent class="flex flex-wrap gap-2">
              <Button
                variant="outline"
                aria-label={m.custom_action_scripts_csv_download({ name: file.name })}
                onClick={() =>
                  downloadText(file.rows.join('\r\n') + '\r\n', file.name, 'text/csv;charset=utf-8')
                }
              >
                {t('Download')}
              </Button>
              <Button
                variant="destructive"
                aria-label={m.custom_action_scripts_csv_delete({ name: file.name })}
                onClick={() => {
                  if (!confirm(t('Delete {name}?', { name: file.name }))) return
                  props.telemetry.remove(file)
                  setFiles([...props.telemetry.files])
                }}
              >
                {t('Delete')}
              </Button>
            </CardContent>
          </Card>
        )}
      </For>
    </div>
  )
}

export function Backup(props: SettingsProps & { refresh: () => void; status: HTMLElement }) {
  async function restore() {
    try {
      const text = await openTextFile(
        'json',
        m.general_rov_settings_config_backup_import_dialog_title(),
      )
      if (text === null) return
      const skipped: string[] = []
      const raw: unknown = JSON.parse(text)
      const next = parseProfile(raw, props.profile, skipped)
      Object.assign(props.profile, next)
      if (raw && typeof raw === 'object' && Object.hasOwn(raw, 'appearance'))
        importThemeSelection(next.appearance)
      props.save()
      const message = props.status.textContent
      props.refresh()
      props.status.textContent =
        message === t('Saved on this device') ? t('Settings imported') : message
      if (skipped.length)
        props.status.textContent +=
          ' · ' + t('Skipped {count} unsupported capability widgets', { count: skipped.length })
    } catch {
      props.status.textContent = t(
        'Could not import these settings. Check the file and instrument types.',
      )
    }
  }
  return (
    <Card data-setting-id="system.configBackup" class="my-8">
      <CardHeader>
        <CardTitle>{m.general_rov_settings_config_backup_title()}</CardTitle>
        <CardDescription>
          {t(
            'Import a simulator profile or supported settings from a Manafish backup. Hardware and network settings are ignored. Discoveries stay on this device.',
          )}
        </CardDescription>
      </CardHeader>
      <CardContent class="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => {
            void restore()
          }}
        >
          {t('Import JSON')}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            void saveTextFile(
              JSON.stringify(props.profile, null, 2),
              'manafish-simulator.json',
              m.general_rov_settings_config_backup_export_dialog_title(),
            )
          }}
        >
          {t('Export JSON')}
        </Button>
      </CardContent>
    </Card>
  )
}
