import { Button } from '@manafishrov/ui/button'
import { batch, createSignal, For, onCleanup, onMount } from 'solid-js'
import { render } from 'solid-js/web'
import Dive from '~icons/material-symbols/vertical-align-bottom'
import Locate from '~icons/material-symbols/my-location'
import Minus from '~icons/material-symbols/remove'
import Plus from '~icons/material-symbols/add'
import { t } from './i18n'
import { references, type Discovery } from './atlas'
import { chartPins, type Location } from './discoveries'
import type { Simulation } from './physics'
import { floorAt } from './terrain'
import { bearing, DiveTrack } from './track'
import type { Species } from './wildlife'
import './chart.css'

const aqua = '#76f3dc',
  amber = '#ffc16c',
  blue = '#98c8ff'
type Point = Pick<Location, 'x' | 'z'>

// Render relief only inside the strip surveyed on this dive. The mask is
// drawn at chart resolution and no bathymetry is sampled outside it.
function soundings(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  scale: number,
  left: number,
  top: number,
) {
  const image = document.createElement('canvas')
  const step = 3
  image.width = Math.ceil(ctx.canvas.clientWidth / step)
  image.height = Math.ceil(ctx.canvas.clientHeight / step)
  const mask = image.getContext('2d', { willReadFrequently: true })!
  mask.scale(1 / step, 1 / step)
  mask.lineWidth = scale * 28
  mask.lineJoin = mask.lineCap = 'round'
  mask.stroke(path)
  const pixels = mask.getImageData(0, 0, image.width, image.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!pixels.data[i + 3]) continue
    const x = left + ((((i / 4) % image.width) + 0.5) * step) / scale
    const z = top + ((Math.floor(i / 4 / image.width) + 0.5) * step) / scale
    const depth = -floorAt(x, z)
    const light = 1 - Math.min(1, depth / 100) ** 0.6
    const contour = depth % 5 < 0.42 ? 14 : 0
    pixels.data[i] = 10 + light * 11 + contour
    pixels.data[i + 1] = 49 + light * 64 + contour
    pixels.data[i + 2] = 78 + light * 45 + contour
  }
  mask.putImageData(pixels, 0, 0)
  ctx.drawImage(image, 0, 0, image.width * step, image.height * step)
}

export function createChart(
  sim: Pick<Simulation, 'position' | 'heading' | 'tether' | 'tetherBends' | 'routedLine'>,
  found: Set<Discovery>,
  sightings: Map<Species, Location>,
  revisit: (id: Discovery) => void,
) {
  const track = new DiveTrack()
  const dialog = document.querySelector<HTMLDialogElement>('#chart')!
  type View = 'route' | 'all-finds' | 'locate' | 'free' | 'pin'
  const [mode, setMode] = createSignal<View>('route')
  const [pins, setPins] = createSignal(new Map<Discovery, Location>())
  const [selectedId, setSelectedId] = createSignal<Discovery>()
  const [survey, setSurvey] = createSignal({ active: false, depth: 0, line: 0, distance: 0 })
  const active = () => survey().active
  const empty = () => !active() && !pins().size
  const selected = () => {
    const id = selectedId()
    return id && pins().get(id)
  }
  let canvas!: HTMLCanvasElement
  let scale = 1,
    cx = 0,
    cz = 0

  function details() {
    const pin = selected()
    if (pin) {
      const { metres, degrees } = bearing(sim.position, pin)
      const depth = Math.round(-pin.y)
      return active()
        ? t('{metres} m · {degrees}° · {depth} m deep', { metres, degrees, depth })
        : t('{depth} m deep', { depth })
    }
    if (active())
      return t('{metres} m travelled · {depth} m deep', {
        metres: survey().distance,
        depth: survey().depth,
      })
    return pins().size ? t('{count} logged', { count: pins().size }) : t('No discoveries yet')
  }

  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!dialog.open || !w || !h) return
    const ctx = canvas.getContext('2d')!
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = w * ratio
    canvas.height = h * ratio
    ctx.scale(ratio, ratio)
    const left = cx - w / (2 * scale),
      top = cz - h / (2 * scale)
    const X = (p: Point) => (p.x - left) * scale,
      Y = (p: Point) => (p.z - top) * scale
    const route = new Path2D()
    if (active()) {
      for (const p of track.points) route.lineTo(X(p), Y(p))
      route.lineTo(X(sim.position), Y(sim.position))
      soundings(ctx, route, scale, left, top)
    }
    const grid =
      [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((n) => n * scale >= 42) ?? 5000
    const size = grid * scale
    ctx.beginPath()
    for (let x = (-left * scale) % size; x < w; x += size) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
    }
    for (let y = (-top * scale) % size; y < h; y += size) {
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
    }
    ctx.strokeStyle = '#a0d9f024'
    ctx.stroke()
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.font = '600 12px "Geist Variable", sans-serif'
    ctx.textAlign = 'center'
    function dot(x: number, y: number, r: number, color: string) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = '#06202d'
      ctx.stroke()
    }
    if (active()) {
      ctx.lineWidth = 2.5
      ctx.strokeStyle = aqua
      ctx.stroke(route)
      const start = track.points[0]
      dot(X(start), Y(start), 5, aqua)
      if (Math.hypot(X(start) - X(sim.position), Y(start) - Y(sim.position)) > 54) {
        ctx.fillStyle = '#d8fff8'
        ctx.fillText(t('Start'), X(start), Y(start) - 11)
      }
    }
    for (const [id, p] of pins()) {
      const x = X(p),
        y = Y(p)
      const color = sightings.has(id as Species) ? blue : amber
      if (p === selected()) dot(x, y, 12, '#ffffff65')
      dot(x, y, 6, color)
    }
    // A plan view of the led-in line helps a pilot retrace a turn
    // without revealing any structure beyond the surveyed track.
    if (survey().line >= 0.1) {
      const line = sim.tether
      ctx.strokeStyle = '#ffde47'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(X(line[0]), Y(line[0]))
      for (let i = 1; i <= sim.tetherBends; i++) ctx.lineTo(X(line[i]), Y(line[i]))
      ctx.stroke()
      for (let i = 1; i <= sim.tetherBends; i++) dot(X(line[i]), Y(line[i]), 3.5, '#ffde47')
    }
    if (active()) {
      ctx.save()
      ctx.translate(X(sim.position), Y(sim.position))
      ctx.rotate((sim.heading * Math.PI) / 180)
      ctx.fillStyle = '#76f3dc30'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 41, -2.21, -0.93)
      ctx.fill()
      const arrow = new Path2D('M0 -12 L9 10 L0 6 L-9 10 Z')
      ctx.strokeStyle = '#052533'
      ctx.lineWidth = 3
      ctx.stroke(arrow)
      ctx.fillStyle = '#f5ffff'
      ctx.fill(arrow)
      ctx.restore()
    }
    const pin = selected()
    if (pin && X(pin) >= 0 && X(pin) <= w && Y(pin) >= 0 && Y(pin) <= h) {
      const name = references[selectedId()!][0]
      const width = ctx.measureText(name).width + 20
      const x = Math.min(w - width / 2 - 4, Math.max(width / 2 + 4, X(pin)))
      const y = Y(pin) < 48 ? Y(pin) + 29 : Y(pin) - 29
      ctx.fillStyle = '#031523ef'
      ctx.beginPath()
      ctx.roundRect(x - width / 2, y - 13, width, 26, 5)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.fillText(name, x, y + 4)
    }
    ctx.lineWidth = 1.6
    ctx.strokeStyle = ctx.fillStyle = '#e0f2f7'
    ctx.fillText('N', w - 24, 23)
    ctx.save()
    ctx.translate(w - 24, 38)
    ctx.fill(new Path2D('M0 -10 L5 7 L0 4 L-5 7 Z'))
    ctx.restore()
    ctx.fillText(grid + ' m', 18 + size / 2, h - 24)
    ctx.stroke(new Path2D('M18 ' + (h - 18) + 'v4h' + size + 'v-4'))
  }

  function fit(view: View) {
    setMode(view)
    const points: Point[] = []
    if (active() && view !== 'free') {
      points.push(sim.position)
      if (view === 'route' || view === 'all-finds') points.push(...track.points)
    }
    if (view === 'all-finds') points.push(...pins().values())
    if (view === 'pin' && selected()) points.push(selected()!)
    if (points.length) {
      const xs = points.map((p) => p.x),
        zs = points.map((p) => p.z)
      const west = Math.min(...xs),
        east = Math.max(...xs),
        north = Math.min(...zs),
        south = Math.max(...zs)
      cx = (west + east) / 2
      cz = (north + south) / 2
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      scale = Math.min(
        Math.max(1, w - 72) / Math.max(1, east - west),
        Math.max(1, h - 88) / Math.max(1, south - north),
        Math.min(w, h) / (view === 'locate' ? (sim.routedLine ? 9 : 38) : 72),
      )
    }
    draw()
  }

  function focus(view: View) {
    setSelectedId(undefined)
    fit(view)
  }

  function zoom(factor: number) {
    scale = Math.max(0.025, Math.min(48, scale * factor))
    fit('free')
  }

  let drag: { x: number; y: number; cx: number; cz: number; pointer: number } | undefined
  function startDrag(e: PointerEvent) {
    if (drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, cx, cz, pointer: e.pointerId }
  }
  function pan(e: PointerEvent) {
    if (drag?.pointer !== e.pointerId) return
    cx = drag.cx - (e.clientX - drag.x) / scale
    cz = drag.cz - (e.clientY - drag.y) / scale
    fit('free')
  }
  function stopDrag(e: PointerEvent) {
    if (drag?.pointer === e.pointerId) drag = undefined
  }
  function pick(e: PointerEvent) {
    if (drag?.pointer !== e.pointerId) return
    const moved = Math.hypot(drag.x - e.clientX, drag.y - e.clientY)
    drag = undefined
    if (moved > 5) return
    let closest = 17
    let hit: Discovery | undefined
    for (const [id, p] of pins()) {
      const distance = Math.hypot(
        (p.x - cx) * scale + canvas.clientWidth / 2 - e.offsetX,
        (p.z - cz) * scale + canvas.clientHeight / 2 - e.offsetY,
      )
      if (distance < closest) {
        closest = distance
        hit = id
      }
    }
    setSelectedId(hit)
    draw()
  }

  function open() {
    batch(() => {
      setPins(chartPins(found, sightings))
      setSurvey({
        active: track.points.length > 0,
        depth: Math.round(-sim.position.y),
        distance: Math.round(track.distance),
        line: track.points.length ? sim.routedLine : 0,
      })
      setSelectedId(undefined)
    })
    dialog.showModal()
    fit(active() ? 'route' : 'all-finds')
  }
  function Chart() {
    onMount(() => {
      const button = document.getElementById('map')!
      button.addEventListener('click', open)
      const observer = new ResizeObserver(() => {
        if (dialog.open) fit(mode())
      })
      observer.observe(canvas)
      onCleanup(() => {
        button.removeEventListener('click', open)
        observer.disconnect()
      })
    })
    return (
      <>
        <div class="chart-controls">
          <Button
            variant="ghost"
            id="route"
            disabled={!active()}
            aria-pressed={mode() === 'route'}
            onClick={() => focus('route')}
          >
            {t('This dive')}
          </Button>
          <Button
            variant="ghost"
            id="all-finds"
            disabled={!pins().size}
            aria-pressed={mode() === 'all-finds'}
            onClick={() => focus('all-finds')}
          >
            {t('All finds')}
          </Button>
          <span class="flex-1" />
          <Button
            variant="ghost"
            size="icon"
            id="locate"
            disabled={!active()}
            aria-pressed={mode() === 'locate'}
            aria-label={t('Centre on ROV')}
            title={t('Centre on ROV')}
            onClick={() => focus('locate')}
          >
            <Locate aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            id="zoom-out"
            disabled={empty()}
            aria-label={t('Zoom out')}
            title={t('Zoom out')}
            onClick={() => zoom(1 / 1.6)}
          >
            <Minus aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            id="zoom-in"
            disabled={empty()}
            aria-label={t('Zoom in')}
            title={t('Zoom in')}
            onClick={() => zoom(1.6)}
          >
            <Plus aria-hidden="true" />
          </Button>
        </div>
        <div class="chart-plot">
          <canvas
            ref={(node) => {
              canvas = node
            }}
            aria-label={t('North-up chart of your current dive and logged discoveries')}
            on:wheel={(event) => {
              event.preventDefault()
              zoom(event.deltaY < 0 ? 1.18 : 1 / 1.18)
            }}
            onPointerDown={startDrag}
            onPointerMove={pan}
            onPointerCancel={stopDrag}
            onLostPointerCapture={stopDrag}
            onPointerUp={pick}
          />
          <div class="chart-empty" hidden={!empty()}>
            {t('Your route will appear here when you dive.')}
          </div>
        </div>
        <div class="chart-key">
          <span>{t('ROV track')}</span>
          <span id="line-key" hidden={survey().line < 0.1}>
            {t('Tether · {metres} m under cover', { metres: survey().line.toFixed(1) })}
          </span>
          <span>{t('Site')}</span>
          <span>{t('Sighting')}</span>
        </div>
        <div class="chart-info">
          <select
            aria-label={t('Select a discovery')}
            disabled={!pins().size}
            value={selectedId() ?? ''}
            onChange={(event) => {
              const value = event.currentTarget.value as Discovery
              setSelectedId(pins().has(value) ? value : undefined)
              fit(selected() ? 'pin' : 'all-finds')
            }}
          >
            <option value="">{pins().size ? t('Select a find') : t('No pins yet')}</option>
            <For each={[...pins().keys()]}>
              {(id) => <option value={id}>{references[id][0]}</option>}
            </For>
          </select>
          <output>{details()}</output>
          <Button
            variant="outline"
            id="chart-revisit"
            class="revisit"
            hidden={!selected()}
            onClick={() => {
              const id = selectedId()
              if (id && pins().has(id)) revisit(id)
            }}
          >
            <Dive aria-hidden="true" />
            {t('New dive here')}
          </Button>
        </div>
      </>
    )
  }
  render(Chart, document.getElementById('chart-content')!)
  return track
}
