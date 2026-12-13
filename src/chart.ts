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
function soundings(ctx: CanvasRenderingContext2D, path: Path2D, scale: number, left: number, top: number) {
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
  sim: Simulation,
  found: Set<Discovery>,
  sightings: Map<Species, Location>,
  revisit: (id: Discovery) => void,
) {
  const track = new DiveTrack()
  const dialog = document.querySelector<HTMLDialogElement>('#chart')!
  const canvas = dialog.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const select = dialog.querySelector('select')!
  const info = dialog.querySelector('output')!
  const lineKey = dialog.querySelector<HTMLElement>('#line-key')!
  const empty = dialog.querySelector<HTMLElement>('.chart-empty')!
  const button = (id: string) => dialog.querySelector<HTMLButtonElement>('#' + id)!
  const revisitButton = button('chart-revisit')
  revisitButton.onclick = () => {
    if (selected()) revisit(select.value as Discovery)
  }
  let pins = new Map<Discovery, Location>()
  let scale = 1,
    cx = 0,
    cz = 0
  let mode = ''
  const active = () => track.points.length > 0
  const selected = () => pins.get(select.value as Discovery)

  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!dialog.open || !w || !h) return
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
    const grid = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((n) => n * scale >= 42) ?? 5000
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
        ctx.fillText('Start', X(start), Y(start) - 11)
      }
    }
    for (const [id, p] of pins) {
      const x = X(p),
        y = Y(p)
      const color = sightings.has(id as Species) ? blue : amber
      if (p === selected()) dot(x, y, 12, '#ffffff65')
      dot(x, y, 6, color)
    }
    // A plan view of the led-in line helps a pilot retrace a turn
    // without revealing any structure beyond the surveyed track.
    lineKey.hidden = !active() || sim.routedLine < 0.1
    if (!lineKey.hidden) {
      const line = sim.tether
      ctx.strokeStyle = '#ffde47'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(X(line[0]), Y(line[0]))
      for (let i = 1; i <= sim.tetherBends; i++) ctx.lineTo(X(line[i]), Y(line[i]))
      ctx.stroke()
      for (let i = 1; i <= sim.tetherBends; i++) dot(X(line[i]), Y(line[i]), 3.5, '#ffde47')
      lineKey.textContent = 'Tether · ' + sim.routedLine.toFixed(1) + ' m under cover'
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
    revisitButton.hidden = !pin
    if (pin && X(pin) >= 0 && X(pin) <= w && Y(pin) >= 0 && Y(pin) <= h) {
      const name = references[select.value as Discovery][0]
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
    if (pin) {
      const { metres, degrees } = bearing(sim.position, pin)
      info.textContent =
        (active() ? metres + ' m · ' + degrees + '° · ' : '') + Math.round(-pin.y) + ' m deep'
    } else {
      info.textContent = active()
        ? Math.round(track.distance) + ' m travelled · ' + Math.round(-sim.position.y) + ' m deep'
        : pins.size
          ? pins.size + ' logged'
          : 'No discoveries yet'
    }
  }

  function fit(view: string) {
    mode = view
    const points: Point[] = []
    if (active() && view !== 'free') {
      points.push(sim.position)
      if (view === 'route' || view === 'all-finds') points.push(...track.points)
    }
    if (view === 'all-finds') points.push(...pins.values())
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
    for (const id of ['route', 'all-finds', 'locate'])
      button(id).setAttribute('aria-pressed', String(id === view))
    draw()
  }
  function zoom(factor: number) {
    scale = Math.max(0.025, Math.min(48, scale * factor))
    fit('free')
  }
  button('zoom-in').onclick = () => zoom(1.6)
  button('zoom-out').onclick = () => zoom(1 / 1.6)
  for (const id of ['route', 'all-finds', 'locate'])
    button(id).onclick = () => {
      select.value = ''
      fit(id)
    }
  select.onchange = () => fit(selected() ? 'pin' : 'all-finds')
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18)
  }
  let drag: { x: number; y: number; cx: number; cz: number } | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, cx, cz }
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    cx = drag.cx - (e.clientX - drag.x) / scale
    cz = drag.cz - (e.clientY - drag.y) / scale
    fit('free')
  }
  canvas.onpointercancel = () => {
    drag = undefined
  }
  canvas.onpointerup = (e) => {
    if (!drag) return
    const moved = Math.hypot(drag.x - e.clientX, drag.y - e.clientY)
    drag = undefined
    if (moved > 5) return
    let closest = 17
    select.value = ''
    for (const [id, p] of pins) {
      const distance = Math.hypot(
        (p.x - cx) * scale + canvas.clientWidth / 2 - e.offsetX,
        (p.z - cz) * scale + canvas.clientHeight / 2 - e.offsetY,
      )
      if (distance < closest) {
        closest = distance
        select.value = id
      }
    }
    draw()
  }
  new ResizeObserver(() => {
    if (dialog.open) fit(mode)
  }).observe(canvas)
  document.getElementById('map')!.onclick = () => {
    pins = chartPins(found, sightings)
    select.replaceChildren(new Option(pins.size ? 'Select a find' : 'No pins yet', ''))
    for (const id of pins.keys()) select.add(new Option(references[id][0], id))
    select.disabled = button('all-finds').disabled = !pins.size
    button('locate').disabled = button('route').disabled = !active()
    empty.hidden = active() || pins.size > 0
    button('zoom-in').disabled = button('zoom-out').disabled = !empty.hidden
    dialog.showModal()
    fit(active() ? 'route' : 'all-finds')
  }
  return track
}
