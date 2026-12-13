import { Euler, Quaternion, TorusGeometry, Vector3 } from 'three'
import { wrecks } from './terrain.ts'
import type { Yard } from './yard.ts'

const iron = 0x574339,
  paint = 0xc6c1a5,
  brass = 0xc19043,
  rust = 0x944b2e,
  oak = 0x74422a
// Metres in ship space. The inspection volumes are shared with the model
// builder, so an exterior shot beside a wall never counts as an interior.
export const rooms = [
  { id: 'kystbas', x: 0, y: 3.13, z: 2.36, w: 3.3, d: 3.05 },
  { id: 'kraft', x: 0, y: 2.43, z: 1, w: 2.54, d: 2.84 },
  ...[0, 1, 2].map((i) => ({
    id: 'titanic' as const,
    x: 0,
    y: 14.28 + i * 2.68,
    z: -29 - i * 1.4,
    w: 24 - i * 2.4,
    d: 25 - i * 2,
  })),
  ...[0, 1, 2].map((i) => ({
    id: 'oriskany' as const,
    x: 17.34,
    y: 38.18 + i * 2.68,
    z: 14.4 - i * 0.96,
    w: 8.7,
    d: 17 - i * 1.3,
  })),
  ...[-42, -19, 6, 29].map((z, i) => ({
    id: 'blucher' as const,
    x: 0.77,
    y: 1.35,
    z,
    w: [11.3, 13.7, 12.35, 9.8][i],
    d: 18,
  })),
] as const
const spaces = wrecks.flatMap((s) => {
  const cabins = rooms.filter((r) => r.id === s.id)
  if (!cabins.length) return []
  return [
    {
      s,
      cabins,
      inverse: new Quaternion()
        .setFromEuler(new Euler(Math.atan(s.grade), s.yaw, s.list, 'YXZ'))
        .invert(),
    },
  ]
})
const local = new Vector3()
export function insideWreck(p: Vector3) {
  for (const { s, cabins, inverse } of spaces) {
    local.subVectors(p, s)
    if (local.lengthSq() > (s.range + 8) ** 2) continue
    const { x, y, z } = local.applyQuaternion(inverse)
    if (
      cabins.some(
        (r) =>
          Math.abs(x - r.x) < r.w / 2 - 0.12 &&
          Math.abs(z - r.z) < r.d / 2 - 0.12 &&
          y > r.y &&
          y < r.y + 2.45,
      )
    )
      return s.id
    if (s.id === 'titanic' && y > 3 && y < 13.9 && Math.abs(x) < 8.2 && z > -10 && z < 30)
      return s.id
    if (s.id === 'oriskany' && y > 15.2 && y < 23.7 && Math.abs(x) < 12 && Math.abs(z) < 75)
      return s.id
  }
}

export function deckhouses(m: Yard, id: (typeof rooms)[number]['id']) {
  for (const r of rooms) {
    if (r.id !== id) continue
    const { x, y, z, w, d } = r
    const tint = id === 'titanic' ? rust : id === 'blucher' ? 0x70756b : paint
    const aft = z - d / 2,
      front = z + d / 2
    m.box(iron, x, y - 0.08, z, w + 0.3, 0.16, d + 0.3, true)
    m.box(tint, x, y + 2.54, z, w + 0.42, 0.18, d + 0.42, true)
    for (const s of [-1, 1]) {
      // Sills stop either side of the door. The open panes above them
      // are separated by actual mullions, including on the end walls.
      const end = z + (s * d) / 2,
        side = x + (s * w) / 2
      m.box(tint, side, y + 0.49, z, 0.11, 0.98, d, true)
      m.box(tint, side, y + 2.24, z, 0.11, 0.42, d, true)
      m.box(iron, side, y + 0.99, z, 0.16, 0.08, d, true)
      const n = Math.max(2, Math.round(d / 1.13))
      for (let j = 0; j <= n; j++)
        m.box(tint, side, y + 1.51, aft + (j * d) / n, 0.115, 1.1, 0.115, true)
      m.box(tint, x, y + 2.24, end, w, 0.42, 0.12, true)
      for (const k of [-1, 1]) {
        const span = (w - 1.02) / 2
        m.box(tint, x + k * (0.51 + span / 2), y + 0.49, end, span, 0.98, 0.12, true)
        const count = Math.max(1, Math.round(span / 1.15))
        for (let j = 0; j < count; j++)
          m.box(tint, x + k * (0.51 + (span * j) / count), y + 1.51, end, 0.107, 1.1, 0.135, true)
      }
      m.rod(rust, [side - s * 0.18, y + 2.27, aft], [side - s * 0.18, y + 2.27, front], 0.048)
    }
    const start = m.vertices.length,
      contactStart = m.solid.length
    for (const s of [-1, 1]) {
      m.box(oak, x + s * w * 0.3, y + 0.32, z, 0.36, 0.59, Math.min(2, d * 0.42), true)
      m.box(0x996542, x + s * w * 0.3, y + 0.63, z, 0.44, 0.06, Math.min(2, d * 0.42))
    }
    const cx = x - w * 0.24,
      cz = front - 0.57
    if (id === 'blucher') {
      // An overhead switchboard, porcelain insulators and cable conduits.
      for (let i = -1; i <= 1; i++) {
        const u = cx + i * 0.6
        m.box(0x3d544e, u, y + 0.93, cz, 0.56, 1.86, 0.46, true)
        for (let k = 0; k < 3; k++) {
          const v = y + 1.5 - k * 0.43
          m.rod(iron, [u, v, cz - 0.22], [u, v, cz - 0.28], 0.13)
          m.rod(paint, [u, v, cz - 0.28], [u, v, cz - 0.29], 0.105)
          m.rod(iron, [u, v, cz - 0.3], [u + 0.068 * Math.sin(i + k), v + 0.07, cz - 0.3], 0.008)
          m.rod(brass, [u - 0.14, v - 0.17, cz - 0.23], [u + 0.14, v - 0.17, cz - 0.23], 0.023)
        }
        m.rod(iron, [u, y + 1.86, cz], [u, y + 2.38, cz], 0.048)
        m.rod(iron, [u, y + 2.38, cz], [u, y + 2.38, cz - 2], 0.048)
      }
    } else if ((id === 'titanic' && y < 19) || (id === 'oriskany' && y < 43)) {
      // Lower decks have a chart table with drawers and a compass binnacle.
      m.box(oak, cx, y + 0.44, cz, 1.8, 0.88, 0.74, true)
      m.box(0x935836, cx, y + 0.91, cz, 1.97, 0.065, 0.86)
      for (let i = -1; i <= 1; i++)
        for (let j = 0; j < 4; j++) {
          const u = cx + 0.58 * i,
            v = y + 0.13 + 0.2 * j
          m.box(0x976443, u, v, cz - 0.38, 0.54, 0.17, 0.045)
          m.rod(brass, [u - 0.056, v, cz - 0.42], [u + 0.056, v, cz - 0.42], 0.016)
        }
      m.rod(brass, [cx + 0.53, y + 0.94, cz], [cx + 0.53, y + 1.16, cz], 0.18)
      m.rod(paint, [cx + 0.53, y + 1.16, cz], [cx + 0.53, y + 1.178, cz], 0.154)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        m.rod(
          iron,
          [cx + 0.53 + 0.11 * Math.sin(a), y + 1.18, cz + 0.11 * Math.cos(a)],
          [cx + 0.53 + 0.146 * Math.sin(a), y + 1.18, cz + 0.146 * Math.cos(a)],
          0.006,
        )
      }
      m.rod(rust, [cx + 0.47, y + 1.19, cz - 0.1], [cx + 0.59, y + 1.19, cz + 0.1], 0.012)
    } else {
      // Nav station with a brass wheel, gauge faces and throttle levers.
      m.box(oak, cx, y + 0.46, cz, 0.91, 0.92, 0.47, true)
      m.box(0x263533, cx, y + 0.94, cz, 0.98, 0.09, 0.53)
      m.rod(brass, [cx, y + 0.87, cz], [cx, y + 0.87, cz - 0.42], 0.057)
      m.part(new TorusGeometry(0.246, 0.024, 6, 24), brass, [cx, y + 0.87, cz - 0.4])
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        m.rod(
          oak,
          [cx, y + 0.87, cz - 0.4],
          [cx + 0.32 * Math.cos(a), y + 0.87 + 0.32 * Math.sin(a), cz - 0.4],
          0.017,
        )
      }
      for (let i = -1; i <= 1; i++) {
        const u = cx + i * 0.23
        m.rod(brass, [u, y + 1, cz], [u, y + 1.17, cz], 0.092)
        m.rod(paint, [u, y + 1.1, cz], [u, y + 1.1, cz - 0.098], 0.069)
        m.rod(iron, [u, y + 1.1, cz - 0.1], [u + i * 0.04, y + 1.145, cz - 0.1], 0.006)
      }
    }
    if (d < 5) continue
    // A clear central passage joins the two exits. Port and starboard
    // aisles have different furniture to help pilots orient on return.
    for (let j = 1; j < d / 3 - 1; j++) {
      const u = aft + 3 * j
      for (const side of [-1, 1]) {
        const a = x + side * (w / 2 - 1.3)
        m.box(iron, a, y + 1.22, u, 0.13, 2.44, 0.16, true)
        m.box(iron, a, y + 2.33, u, 2.55, 0.16, 0.12)
        if (side === 1) {
          for (const h of [0.38, 1.32]) {
            m.box(oak, a + 0.57, y + h, u + 1, 0.93, 0.13, 1.94, true)
            m.box(0x536758, a + 0.59, y + h + 0.11, u + 0.29, 0.62, 0.15, 0.43)
          }
        } else {
          m.box(0x42514b, a - 0.41, y + 0.89, u + 0.6, 0.71, 1.78, 1.25, true)
          for (let k = 0; k < 6; k++)
            m.box(iron, a - 0.04, y + 1.29 + 0.05 * k, u + 0.6, 0.04, 0.026, 0.74)
          m.rod(brass, [a, y + 0.67, u + 0.24], [a, y + 0.95, u + 0.24], 0.022)
        }
      }
    }
    if (id === 'blucher') {
      // Fittings bolted to the capsized ship hang from the deck above.
      for (const data of [m.vertices, m.solid]) {
        for (let i = data === m.vertices ? start : contactStart; i < data.length; i += 3) {
          data[i] = 2 * x - data[i]
          data[i + 1] = 2 * y + 2.45 - data[i + 1]
        }
      }
    }
  }
}
