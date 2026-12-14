import type { KeyboardKey } from '@/stores/configTypes'
import { z } from 'zod'
import * as sensor from '@/features/settings/forms/camera/constants'
import { BUILT_IN_THEMES } from '@/features/theme/themes'
import { isKeyboardKey } from '@/input/bindings'
import {
  MODEL_PARTS,
  PRINT_MATERIALS,
  createDefaultModelAppearance,
} from '@/stores/modelAppearance'
import { type OverlayWidgetOptions, OverlayAnchor, OverlayWidgetType } from '@/stores/overlayTypes'
import { actions, controlDefaults } from './input'
import { defaultOverlay, insideGrid } from './overlay/layout'
import { isVirtualReading } from './overlay/readings'
import factory from './factory.json' with { type: 'json' }
import { factoryTuning, tuningValues } from './tuning'
import { balances, cameraDefaults, denoise, maxRate, widths, profiles, levels } from './video'

const themes = BUILT_IN_THEMES.map((theme) => theme.label)
export const storageKey = 'manafish.setup.v2'

export function defaults(touch = false) {
  return {
    ...controlDefaults(touch),
    ...factoryTuning(),
    overlay: defaultOverlay(),
    rovName: '',
    blackbox: false,
    appearance: { mode: 'dark', theme: 'Manafish' },
    modelAppearance: createDefaultModelAppearance(),
    camera: cameraDefaults(),
    automaticBitrate: true,
    detection: { confidenceThreshold: 0.4, enabled: false, showLabels: true, showTrackIds: false },
  }
}
export type Profile = ReturnType<typeof defaults>

const percent = z.number().min(0).max(100)
const gain = (min: number, max: number) =>
  z.object({
    kp: percent,
    ki: percent,
    kd: percent,
    rate: z.number().min(min).max(max),
  })
const axis = gain(5, 360)
const integer = z.int().nonnegative()
const setting = z.number().min(-1).max(1)
const picture = z.number().min(sensor.MIN_IMAGE_ADJUSTMENT).max(sensor.MAX_IMAGE_ADJUSTMENT)
const matrixRow = z.array(setting).length(8)
const key = z.custom<KeyboardKey>(
  (value) => typeof value === 'string' && value !== 'Escape' && isKeyboardKey(value),
)
const button = z.object({
  input: z.strictObject({ Button: integer }),
  minValue: z.number().min(0).max(1),
  maxValue: z.number().min(0).max(1),
})
const stick = z.object({
  input: z.strictObject({ Axis: integer }),
  minValue: setting,
  maxValue: setting,
})
const gamepad = z.union([button, stick]).refine((v) => v.minValue !== v.maxValue)
const widget = z.object({
  id: z.string().min(1),
  type: z.enum(OverlayWidgetType),
  anchor: z.enum(OverlayAnchor),
  column: integer,
  row: integer,
  columnSpan: integer,
  rowSpan: integer,
  options: z
    .object({
      sourceId: z.string().optional(),
      sourceKind: z.enum(['reading', 'action']).optional(),
      label: z.string().optional(),
      icon: z.string().optional(),
      display: z
        .enum([
          'text',
          'array',
          'badge',
          'status',
          'warningYellow',
          'warningRed',
          'ping',
          'bar',
          'verticalBar',
          'button',
        ])
        .optional(),
      minimum: z.number().optional(),
      maximum: z.number().optional(),
      decaySeconds: z.number().optional(),
    })
    .default({})
    .transform((options): OverlayWidgetOptions =>
      Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)),
    ),
})
const unique = (items: { id: string }[]) =>
  new Set(items.map((item) => item.id)).size === items.length
const layout = z
  .object({
    id: z.string().min(1),
    name: z.string().trim(),
    columns: z.literal(64),
    rows: z.literal(48),
    widgets: z
      .array(widget)
      .max(Math.floor((64 * 48) / 9))
      .refine(unique),
  })
  .refine((l) => l.widgets.every((w) => insideGrid(l, w)))
const schema = z.object({
  rovName: z.string().max(32),
  blackbox: z.boolean(),
  automaticBitrate: z.boolean(),
  keyboard: z.record(
    z.enum(actions),
    z
      .object({ key, minValue: z.literal([0, 1]), maxValue: z.literal([0, 1]) })
      .refine((bind) => bind.minValue !== bind.maxValue)
      .nullable(),
  ),
  selectedGamepadId: z.string().nullable(),
  gamepad: z.record(z.string(), z.record(z.enum(actions), gamepad.nullable())),
  touchControls: z.object({
    enabled: z.boolean(),
    hideWithGamepad: z.boolean(),
    swapSides: z.boolean(),
    size: z.enum(['small', 'medium', 'large']),
  }),
  appearance: z.object({ mode: z.enum(['light', 'dark', 'system']), theme: z.enum(themes) }),
  modelAppearance: z.object({
    parts: z.record(
      z.enum(MODEL_PARTS),
      z.object({
        color: z.union([z.string().regex(/^#[0-9a-f]{6}$/i), z.literal('translucent')]),
        material: z.enum(PRINT_MATERIALS),
      }),
    ),
  }),
  detection: z.object({
    enabled: z.boolean(),
    confidenceThreshold: z.number().min(0).max(1),
    showLabels: z.boolean(),
    showTrackIds: z.boolean(),
  }),
  camera: z
    .object({
      profile: z.enum(Object.keys(profiles) as (keyof typeof profiles)[]),
      level: z.enum(Object.keys(levels) as (keyof typeof levels)[]),
      width: integer.refine((value) => widths.includes(value)),
      height: integer,
      framerate: integer.min(sensor.MIN_FRAMERATE),
      cropFov: z.boolean(),
      bitrate: z
        .number()
        .min(sensor.MIN_BITRATE_MBPS * sensor.BITRATE_BPS_PER_MBPS)
        .max(sensor.MAX_BITRATE_MBPS * sensor.BITRATE_BPS_PER_MBPS),
      keyframeInterval: integer.min(sensor.MIN_KEYFRAME_INTERVAL).max(sensor.MAX_KEYFRAME_INTERVAL),
      awb: z.enum(Object.keys(balances) as (keyof typeof balances)[]),
      denoise: z.enum(Object.keys(denoise) as (keyof typeof denoise)[]),
      brightness: z.number().min(sensor.MIN_BRIGHTNESS).max(sensor.MAX_BRIGHTNESS),
      contrast: picture,
      saturation: picture,
      sharpness: picture,
      exposureValue: z.number().min(sensor.MIN_EXPOSURE_VALUE).max(sensor.MAX_EXPOSURE_VALUE),
      rotation: z.union([z.literal(0), z.literal(180)]),
      hflip: z.boolean(),
      vflip: z.boolean(),
    })
    .refine((c) => c.height === c.width * 0.75 && c.framerate <= maxRate(c.width, c.cropFov)),
  power: z
    .object({
      thrustersLimit: percent,
      actionsLimit: percent,
      regulatorLimit: percent,
      minBatteryVoltage: z.number().positive(),
      maxBatteryVoltage: z.number().positive(),
    })
    .refine((p) => p.maxBatteryVoltage > p.minBatteryVoltage),
  regulator: z.object({
    pitch: axis,
    roll: axis,
    yaw: axis,
    depth: gain(0.1, 3),
    fpvMode: z.boolean(),
  }),
  directionCoefficients: z.object({ surge: percent, sway: percent, heave: percent }),
  fluidType: z.enum(['freshwater', 'saltwater']),
  smoothingFactor: z.number().min(0).max(1),
  thrusterPinSetup: z.object({
    identifiers: z.array(integer.max(7)).length(8),
    spinDirections: z.array(z.union([z.literal(-1), z.literal(1)])).length(8),
  }),
  thrusterAllocation: z.array(matrixRow).length(8),
  nullspaceVectors: z.array(matrixRow).max(8),
  overlay: z
    .object({ activeLayoutId: z.string(), layouts: z.array(layout).min(1).refine(unique) })
    .refine((o) => o.layouts.some((l) => l.id === o.activeLayoutId)),
})

export function parseProfile(raw: unknown, base: Profile, skipped?: string[]): Profile {
  const incoming = z.record(z.string(), z.unknown()).parse(raw)
  if (!Object.keys(base).some((k) => Object.hasOwn(incoming, k)))
    throw Error('No supported settings')
  for (const name of [
    'appearance',
    'camera',
    'power',
    'detection',
    'touchControls',
    'directionCoefficients',
  ] as const) {
    if (Object.hasOwn(incoming, name))
      incoming[name] = { ...base[name], ...z.record(z.string(), z.unknown()).parse(incoming[name]) }
  }
  if (incoming.overlay === null) incoming.overlay = defaultOverlay()
  if (incoming.modelAppearance === null) incoming.modelAppearance = createDefaultModelAppearance()
  const next = schema.parse({ ...base, ...incoming })
  tuningValues(next)
  for (const layout of next.overlay.layouts) {
    layout.widgets = layout.widgets.filter((w) => {
      if (
        w.type !== 'capability' ||
        (w.options.sourceKind === 'reading' && isVirtualReading(w.options.sourceId))
      )
        return true
      skipped?.push(w.id)
      return false
    })
  }
  return next
}

export function loadProfile() {
  const base = defaults(matchMedia('(pointer: coarse)').matches)
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved !== null) return parseProfile(JSON.parse(saved), base)
    const prior = parseProfile(
      JSON.parse(localStorage.getItem('manafish.setup.v1') ?? 'null'),
      base,
    )
    if (
      !prior.nullspaceVectors.length &&
      JSON.stringify(prior.thrusterAllocation) === JSON.stringify(factory.thrusterAllocation)
    ) {
      prior.thrusterAllocation = base.thrusterAllocation
    }
    return prior
  } catch {
    return base
  }
}
