type Point = { x: number; z: number }

// Store a horizontal track only in memory. Thin old samples on unusually
// long dives so the chart stays cheap to redraw even after hours at sea.
export class DiveTrack {
  points: Point[] = []
  distance = 0
  private spacing = 0.55

  begin({ x, z }: Point) {
    this.points = [{ x, z }]
    this.distance = 0
    this.spacing = 0.55
  }

  sample({ x, z }: Point) {
    const last = this.points.at(-1)
    if (!last) return
    const step = Math.hypot(x - last.x, z - last.z)
    if (step < this.spacing) return
    this.distance += step
    if (this.points.length >= 16384) {
      this.points = this.points.filter((_, i) => i % 2 === 0)
      this.spacing *= 2
    }
    this.points.push({ x, z })
  }
}

export function bearing(from: Point, to: Point) {
  const east = to.x - from.x,
    north = from.z - to.z
  return {
    metres: Math.round(Math.hypot(east, north)),
    degrees: (Math.round((Math.atan2(east, north) * 180) / Math.PI) + 360) % 360,
  }
}
