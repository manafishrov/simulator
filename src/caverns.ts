import * as T from 'three'
import { ceiling, floorAt, heightAt, randomSequence } from './terrain.ts'
import type { WreckContacts } from './contacts.ts'
import { Yard, type Point } from './yard.ts'

// Flowstone buttresses frame the drop into the western sink. Each rib
// flares at both ends and twists around a narrower waist.
function buttresses() {
  const m = new Yard()
  const rng = randomSequence(1353)
  for (const [x, z, width] of [
    [29, -10, 1.38],
    [30, 1, 1.24],
    [33, -15, 1.03],
    [41, 4, 1.7],
    [41, -14, 1.23],
    [44, 0, 0.83],
    [25, -3, 0.61],
    [40, -16, 0.69],
    [27, -15, 0.74],
    [35, 5, 0.77],
  ]) {
    const top = heightAt(ceiling, x, z) + 0.6,
      bottom = floorAt(x, z) - 1
    const phase = rng() * 6.28
    const ring = (i: number, j: number): Point => {
      const t = i / 22,
        angle = (j * Math.PI) / 18
      const curl = phase + angle * 7 + 1.3 * Math.sin(4 * t + phase)
      const rib = 0.83 + 0.12 * Math.sin(curl) + 0.09 * Math.cos(angle * 13 - 0.8 * t)
      const r =
        width * rib * (0.7 + 0.25 * Math.sin(4 * t + phase) + 1.33 * t ** 9 + 1.86 * (1 - t) ** 6)
      return [
        x + Math.cos(angle) * r + 0.3 * Math.sin(8 * t + phase),
        bottom + (top - bottom) * t,
        z + Math.sin(angle) * r,
      ]
    }
    for (let j = 0; j < 36; j++) {
      const tone = [0xc9ab82, 0xad9673, 0x97846b, 0xe2cba2][Math.floor(rng() * 4)]
      for (let i = 0; i < 22; i++)
        m.panel(ring(i, j), ring(i + 1, j), ring(i + 1, j + 1), ring(i, j + 1), tone)
    }
  }
  return m
}

// Selenite grows in groups of inclined, flat-sided twins. Keep a clear
// lane above the crossing blades so either entrance works with the tether.
function gypsum() {
  const m = new Yard()
  const rng = randomSequence(193)
  function blade(x: number, z: number, h: number, w: number, lean: number, azimuth: number) {
    const hanging = lean > Math.PI / 2
    const root = new T.Vector3(
      x,
      hanging ? heightAt(ceiling, x, z) + 0.36 : floorAt(x, z) - 0.22,
      z,
    )
    const axis = new T.Vector3(
      Math.sin(azimuth) * Math.sin(lean),
      Math.cos(lean),
      Math.cos(azimuth) * Math.sin(lean),
    )
    const across = new T.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth))
    across.applyAxisAngle(axis, rng() * Math.PI)
    const depth = new T.Vector3().crossVectors(axis, across)
    const edge = [
      [-1, -0.24],
      [-0.62, -0.55],
      [0.99, -0.55],
      [1, 0.23],
      [0.62, 0.55],
      [-1, 0.55],
    ]
    const section = (level: number) =>
      edge.map(([a, b]): Point => {
        const end = level === 2
        const length =
          level === 0 ? -0.4 : level === 1 ? h - w * 1.7 : h - w * (0.66 - 0.59 * a + 0.1 * b)
        const scale = end ? 0.68 : 1
        return root
          .clone()
          .addScaledVector(axis, length)
          .addScaledVector(across, a * w * scale)
          .addScaledVector(depth, b * w * scale)
          .toArray()
      })
    const tones = [0xc8eaec, 0xfff3d8, 0x9ecbdb, 0xe2efeb, 0xfcf4e7, 0x8bb3c7]
    m.skin([section(0), section(1), section(2)], (i, j) => (i === 2 ? 0xfff7ea : tones[j]))
  }
  for (const [x, z, h, w, a] of [
    [26, -32, 10.8, 0.57, 1.11],
    [37, -33, 10, 0.48, -1.04],
    [33, -34, 9, 0.52, -0.75],
    [25, -26, 9, 0.41, 1.85],
    [37, -27, 10.7, 0.52, -1.9],
    [30, -35, 11, 0.35, 0.32],
    [35, -24, 7.8, 0.4, -2.2],
    [30, -24, 6, 0.32, 2.5],
    [32, -29, 4.5, 0.28, 0.91],
    [37, -20, 7, 0.31, -1.3],
    [29, -19, 6.2, 0.32, 1.7],
  ]) {
    blade(x, z, h, w, 0.16 + rng() * 0.76, a)
    for (let i = 0; i < 16; i++) {
      const angle = rng() * Math.PI * 2,
        d = rng() * 1.9
      const size = 0.11 + 0.68 * rng() ** 3
      blade(
        x + d * Math.sin(angle),
        z + d * Math.cos(angle),
        h * size,
        w * (0.19 + size * 0.51),
        rng() * 1.14,
        a + rng() * 3 - 1.5,
      )
    }
  }
  for (const [x, z, a] of [
    [26, -28, 1.25],
    [33, -36, 0.25],
    [38, -32, -1.5],
    [36, -25, -1.67],
    [27, -34, 1.12],
  ]) {
    blade(x, z, 7 + rng() * 4, 0.33 + 0.14 * rng(), Math.PI - 0.34 - rng() * 0.52, a)
    for (let j = 0; j < 10; j++)
      blade(
        x + rng() - 0.5,
        z + rng() - 0.5,
        1.1 + 4 * rng(),
        0.08 + 0.17 * rng(),
        Math.PI - rng() * 0.96,
        a + rng() - 0.5,
      )
  }
  return m
}

// A convex wall seals the back of the painted gallery. UVs follow the
// folds in the stone, so the pigment stays on the actual contact surface.
function gallery(contacts: WreckContacts) {
  const wall = new T.PlaneGeometry(18, 16, 64, 48)
  const p = wall.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = -p.getX(i),
      y = p.getY(i)
    const relief =
      0.23 * Math.cos(0.94 * x + y * 0.42) +
      0.079 * Math.sin(3 * y - 0.9 * x) +
      0.047 * Math.sin(5 * x + 3 * y)
    p.setXYZ(i, 32 + x, -12 + y, 24.5 - 0.066 * x * x + relief + 5 * (y / 8) ** 4)
  }
  wall.computeVertexNormals()
  wall.setAttribute(
    'color',
    new T.Float32BufferAttribute(new Float32Array(p.count * 3).fill(0.75), 3),
  )
  contacts.add(wall.toNonIndexed())
  return wall
}

export function caveStructures(
  scene: T.Object3D,
  contacts: WreckContacts,
  stone: T.Material,
  crystal: T.Material,
  paint: T.Material,
) {
  const meshes = [
    new T.Mesh(buttresses().finish(contacts), stone),
    new T.Mesh(gypsum().finish(contacts), crystal),
    new T.Mesh(gallery(contacts), paint),
  ]
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingSphere()
    scene.add(mesh)
  }
  return meshes
}

// Original charcoal contours and blown ochre stencils. Only pigment is
// baked here. The water shader supplies limestone, lamp relief and haze.
export function pigment() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1820
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff2d5'
  c.fillRect(0, 0, canvas.width, canvas.height)
  const rng = randomSequence(768)
  const strokes = [
    'M 9 92 Q 30 59 51 43 L 61 21 L 63 37 L 78 24 L 75 42 Q 114 27 140 45 C 181 75 214 51 239 57 Q 290 52 296 99 Q 296 124 279 145 L 276 181 L 287 198 L 268 196 L 254 158 L 248 137',
    'M 256 122 Q 209 160 135 131 L 127 154 L 104 190 L 88 192 L 114 145 L 112 107 Q 108 84 76 78 L 34 103 Q 16 110 9 92',
    'M 293 80 Q 321 103 313 159 Q 303 135 303 121',
    'M 134 131 L 144 155 L 145 193 L 130 194 L 130 163',
    'M 241 136 L 232 149 L 240 183 L 253 185 L 244 156 L 258 141',
    'M 52 62 L 62 58 L 57 63 Z M 19 93 l 6 -5',
  ]
  for (const [x, y, s, angle] of [
    [978, 853, 1.08, -0.09],
    [1184, 724, 0.73, 0.18],
    [877, 914, -0.71, 0.24],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(s, Math.abs(s))
    const body = new Path2D(
      strokes[0] + ' L 256 122 ' + strokes[1].replace('M 256 122 ', '') + ' Z',
    )
    c.fillStyle = '#97331391'
    c.fill(body)
    c.lineCap = 'round'
    for (const stroke of strokes) {
      for (let i = 0; i < 7; i++) {
        c.save()
        c.translate(rng() * 6 - 3, rng() * 5 - 2)
        c.strokeStyle = i < 4 ? '#85301070' : '#2d1810a6'
        c.lineWidth = i < 4 ? 7 : 2.3
        c.stroke(new Path2D(stroke))
        c.restore()
      }
    }
    for (let i = 0; i < 47; i++) {
      const t = i / 46
      const u = 72 + 80 * t,
        v = 42 + 12 * t - 9 * Math.sin(3.8 * t)
      c.beginPath()
      c.moveTo(u, v)
      c.lineTo(u + 4 + rng() * 7, v - 5 - rng() * 13)
      c.strokeStyle = '#37190e9c'
      c.lineWidth = 3
      c.stroke()
    }
    c.restore()
  }
  const hand = new Path2D(
    'M -15 43 L -17 26 Q -41 3 -37 -1 Q -34 -5 -18 6 L -24 -27 Q -21 -37 -15 -27 L -9 -5 L -12 -42 Q -8 -50 -5 -41 L -1 -8 L 1 -47 Q 6 -54 8 -45 L 8 -7 L 14 -37 Q 20 -44 21 -33 L 19 -1 Q 23 11 12 28 L 13 45 Z',
  )
  const print = document.createElement('canvas')
  print.width = print.height = 144
  const ink = print.getContext('2d')!
  ink.translate(72, 72)
  ink.fillStyle = '#821f0a'
  for (let i = 0; i < 11500; i++) {
    const a = rng() * Math.PI * 2,
      d = 69 * Math.sqrt(rng())
    ink.globalAlpha = 0.68 * (1 - d / 69)
    ink.fillRect(d * Math.sin(a), d * Math.cos(a), 1.9, 1.9)
  }
  ink.globalAlpha = 1
  ink.globalCompositeOperation = 'destination-out'
  ink.fill(hand)
  for (const [x, y, angle] of [
    [914, 869, -0.24],
    [873, 837, 0.27],
    [1068, 777, -0.44],
    [1308, 956, 0.42],
    [1142, 1091, 0.15],
    [722, 863, -0.62],
    [1407, 876, 0.41],
    [858, 1113, -0.11],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(0.76, 0.76)
    c.drawImage(print, -72, -72)
    c.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
