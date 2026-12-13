import * as T from 'three'
import { Yard, type Point } from './yard.ts'

export function crownJelly() {
  const m = new Yard()
  const bell: Point[][] = []
  for (let i = 0; i <= 16; i++) {
    const v = i / 16,
      a = v * 1.98
    const ring: Point[] = []
    for (let j = 0; j < 96; j++) {
      const angle = (j * Math.PI) / 48
      const groove = 1 - 0.16 * Math.exp(-((v - 0.57) ** 2) * 270)
      const r = 0.074 * Math.sin(a) * groove * (1 + 0.062 * Math.cos(angle * 24) * v ** 2)
      ring.push([
        r * Math.cos(angle),
        0.046 * Math.cos(a) + 0.004 * v ** 5 * Math.cos(angle * 24),
        r * Math.sin(angle),
      ])
    }
    bell.push(ring)
  }
  m.skin(bell, (i) => (i < 10 ? 0x95132d : 0xe43956))
  m.part(new T.SphereGeometry(1, 24, 12).scale(0.039, 0.023, 0.039), 0x710621, [0, 0.011, 0])
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const length = i === 12 ? 0.59 : 0.048 + 0.053 * (0.5 + 0.5 * Math.sin(i * 32.7))
    const points = Array.from({ length: 15 }, (_, k) => {
      const t = k / 14
      const r = 0.068 + 0.022 * Math.sin(3.2 * t) + 0.017 * t
      const curl = a + 0.21 * t * Math.sin(5 * t + i)
      return new T.Vector3(
        r * Math.cos(curl) - 0.57 * t * length,
        -0.014 - t * length,
        r * Math.sin(curl),
      )
    })
    m.part(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), i === 12 ? 48 : 14, 0.0014, 4),
      0xff7164,
      [0, 0, 0],
    )
  }
  return m
}

export function ribbonJelly() {
  const m = new Yard()
  const strips: Point[][] = []
  for (let i = 0; i <= 112; i++) {
    const u = i / 56 - 1
    const height = 0.048 * Math.sqrt(1 - 0.997 * u * u) * (0.8 + 0.48 * Math.exp(-u * u * 130))
    const section: Point[] = []
    for (let j = 0; j < 12; j++) {
      const a = (Math.PI * j) / 6
      section.push([height * 0.19 * Math.cos(a), height * Math.sin(a), u * 0.735])
    }
    strips.push(section)
  }
  m.skin(strips, () => 0x6bacc9)
  return m
}
