import assert from 'node:assert/strict'
import { test } from 'vitest'
import { intersects } from '@/features/cockpit/geometry'
import { piloting, viewing } from '../src/overlay/layout.ts'
import { presentWidgets } from '@/features/overlay/presentation'
import { addLayout, getActiveLayout } from '@/stores/overlayLayout'
import type { OverlayWidget } from '@/stores/overlayTypes'
import { defaults, parseProfile } from '../src/profile'

test('app layout copies and custom reading options survive a simulator profile round trip', () => {
  const profile = defaults()
  const pitch: OverlayWidget = {
    id: 'pitch',
    type: 'capability',
    anchor: 'center',
    column: 12,
    row: 20,
    columnSpan: 14,
    rowSpan: 4,
    options: {
      sourceKind: 'reading',
      sourceId: 'rov.pitch',
      display: 'bar',
      minimum: -90,
      maximum: 90,
      label: 'Pitch',
    },
  }
  profile.overlay = addLayout(
    profile.overlay,
    {
      ...viewing,
      name: 'Inspection',
      widgets: [
        ...viewing.widgets,
        pitch,
        {
          ...pitch,
          id: 'custom',
          row: 24,
          options: { sourceKind: 'reading', sourceId: 'script.pressure' },
        },
        {
          ...pitch,
          id: 'action',
          row: 28,
          options: { sourceKind: 'action', sourceId: 'script.sample' },
        },
        {
          ...pitch,
          id: 'health',
          row: 32,
          options: { sourceKind: 'reading', sourceId: 'rov.health' },
        },
      ],
    },
    [piloting, viewing],
  )
  const skipped: string[] = []
  const restored = parseProfile(JSON.parse(JSON.stringify(profile)), defaults(), skipped)
  assert.deepEqual(skipped, ['custom', 'action', 'health'])
  assert.equal(restored.overlay.activeLayoutId, profile.overlay.activeLayoutId)
  const active = getActiveLayout(restored.overlay)!
  assert.equal(active.name, 'Inspection')
  assert.deepEqual(active.widgets, [...viewing.widgets, pitch])
})

test('Piloting aligns the instruments with the camera and preserves the app stacks', () => {
  const scene = { x: 0, y: 0, width: 1440, height: 900 }
  const reference = { x: 120, y: 0, width: 1200, height: 900 }
  const widgets = presentWidgets(piloting, scene, { reference })
  assert.equal(widgets.size, 21)
  assert.equal(widgets.get('connection-status')!.x, 128)
  const attitude = widgets.get('attitude')!
  const work = widgets.get('work')!
  assert.equal(attitude.width, Math.floor((14 * 1200) / 64 - 4))
  assert.equal(attitude.width, attitude.height)
  assert.equal(work.width, attitude.width)
  assert.equal(work.y + work.height + 4, attitude.y)
  for (let i = 1; i <= 8; i++) {
    const rpm = widgets.get('thruster-rpm-' + i)!
    assert.equal(rpm.x + rpm.width, 1312)
    assert.equal(rpm.y, widgets.get('thruster-rpm-1')!.y + (i - 1) * 24)
  }
  const minimal = presentWidgets(viewing, scene, { reference })
  assert.deepEqual([...minimal.keys()].sort(), [
    'battery',
    'connection-status',
    'depth',
    'recording',
  ])
})

test('a short phone leaves room for readings, the toolbar and both touch clusters', () => {
  const scene = { x: 0, y: 0, width: 360, height: 640 }
  const reference = { x: 0, y: 72, width: 360, height: 270 }
  const obstacles = [
    { x: 20, y: 20, width: 88, height: 44 },
    { x: 252, y: 20, width: 88, height: 44 },
    { x: 20, y: 357.6, width: 128, height: 262.4 },
    { x: 212, y: 416, width: 128, height: 204 },
  ]
  const widgets = presentWidgets(piloting, scene, { reference, obstacles })
  const occupied = [...obstacles]
  for (const [id, rect] of widgets) {
    assert(rect.x >= 0 && rect.y >= 0, id)
    assert(rect.x + rect.width <= scene.width && rect.y + rect.height <= scene.height, id)
    assert(!occupied.some((other) => intersects(rect, other, 0)), id)
    occupied.push(rect)
  }
})
