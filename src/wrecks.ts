import surveyHulls from './surveyHulls.json' with { type: 'json' }
import { deckhouses } from './interiors.ts'
import * as T from 'three'
import type { WreckContacts } from './contacts.ts'
import { randomSequence, wrecks } from './terrain.ts'
import { Yard, type Point } from './yard.ts'
import { blucher, oriskany, titanic } from './largeWrecks.ts'
import { gomphothere, locomotives, reefBase, campanile, submersible, temple } from './sites.ts'

const iron = 0x544237,
  oxide = 0x9b552c,
  timber = 0x846043,
  paint = 0xb5b69c
const dark = 0x182728,
  grey = 0x727c74

function ship(site: (typeof wrecks)[number], tug: boolean) {
  const m = new Yard()
  const half = site.length / 2,
    beam = site.beam / 2
  const deck = tug ? 2.16 : 2.82
  const red = tug ? 0x3c4844 : 0x9e3821
  const widths = tug
    ? [0.44, 0.79, 0.96, 1, 1, 0.98, 0.82, 0.56, 0.04]
    : [0.74, 0.94, 0.99, 1, 1, 0.96, 0.79, 0.48, 0.025]
  const frames = widths.map((f, i) => {
    const z = half * (i / 4 - 1),
      w = beam * f,
      h = deck + 0.42 * (z / half) ** 2
    return { z, w, h }
  })
  m.skin(
    frames.map(({ w, h, z }) => [
      [-w, h, z],
      [-w * 0.98, h - 0.24, z],
      [-w * 0.94, 0.99, z],
      [-w * 0.66, 0.24, z],
      [-w * 0.16, 0, z],
      [w * 0.16, 0, z],
      [w * 0.66, 0.24, z],
      [w * 0.94, 0.99, z],
      [w * 0.98, h - 0.24, z],
      [w, h, z],
    ]),
    (_, j) => (j === 9 ? timber : j === 0 || j === 8 ? paint : j === 1 || j === 7 ? red : iron),
  )
  for (const side of [-1, 1]) {
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1],
        b = frames[i]
      const at = (s: typeof a, y: number): Point => [side * s.w, s.h + y, s.z]
      m.rod(iron, at(a, 0), at(b, 0), 0.072)
      m.rod(iron, at(a, 0), at(a, 0.65), 0.034)
      if (i !== (side > 0 ? 3 : 6)) {
        m.rod(iron, at(a, 0.65), at(b, 0.65), 0.033)
        m.rod(oxide, at(a, 0.34), at(b, 0.34), 0.015)
      }
      if (i > 1 && i < 7) {
        m.rod(dark, [side * a.w * 0.95, a.h - 0.58, a.z], [side * a.w, a.h - 0.58, a.z], 0.145)
        if (i % 2 === 0) {
          m.part(new T.TorusGeometry(0.31, 0.108, 7, 18).rotateY(Math.PI / 2), dark, [
            side * (a.w + 0.066),
            a.h - 0.39,
            a.z,
          ])
          m.rod(timber, at(a, 0.3), [side * (a.w + 0.066), a.h - 0.24, a.z], 0.028)
        }
      }
    }
  }
  const z = tug ? 1 : 2.36,
    h = deck + 1.13
  deckhouses(m, tug ? 'kraft' : 'kystbas')
  for (const side of [-1, 1]) {
    for (const a of [-0.16, 0.16]) {
      m.rod(
        iron,
        [side * 0.68 + a, deck + 0.23, half * 0.73],
        [side * 0.68 + a, deck + 0.58, half * 0.73],
        0.088,
      )
    }
  }
  // Broken rigging, a tow drum and the after hatch.
  m.rod(oxide, [-0.91, deck + 0.62, -2.8], [0.91, deck + 0.62, -2.8], 0.41, true)
  for (const s of [-1, 1]) {
    m.rod(iron, [s * 0.79, deck + 0.62, -2.8], [s * 0.9, deck + 0.62, -2.8], 0.59)
    m.box(iron, s * 0.79, deck + 0.32, -2.8, 0.19, 0.57, 0.85)
  }
  m.box(dark, 0, deck + 0.28, -4.97, 1.8, 0.28, 1.57, true)
  for (let j = -3; j <= 3; j++) m.box(timber, 0.24 * j, deck + 0.43, -4.97, 0.21, 0.06, 1.56)
  if (tug) {
    m.rod(iron, [0, deck, -1.33], [0.29, deck + 3.64, -1.59], 0.49, true)
    m.rod(oxide, [0.29, deck + 3.6, -1.59], [0.31, deck + 3.91, -1.61], 0.52)
    m.rod(dark, [0.31, deck + 3.91, -1.61], [0.33, deck + 4.16, -1.63], 0.5)
    for (const s of [-1, 1])
      m.rod(iron, [s * 1.6, deck + 0.03, -3.7], [s * 0.07, deck + 1.87, -3.7], 0.095, true)
  } else {
    for (const s of [-1, 1]) {
      m.rod(oxide, [s * 1.96, deck, -4.2], [s * 1.54, deck + 3.47, -5.3], 0.113, true)
      m.rod(iron, [s * 1.54, deck + 3.47, -5.3], [s * 1.85, deck, -2.4], 0.065)
      m.rod(iron, [s * 1.54, deck + 3.47, -5.3], [0.4, h + 3, z], 0.018)
    }
    m.rod(oxide, [-1.57, deck + 3.47, -5.3], [1.57, deck + 3.47, -5.3], 0.119, true)
  }
  m.rod(iron, [0, h + 1.45, z], [0.59, h + 3.81, z - 0.56], 0.065, true)
  m.rod(grey, [-0.69, h + 2.98, z - 0.38], [1.49, h + 2.98, z - 0.38], 0.043)
  m.rod(iron, [0.59, h + 3.81, z - 0.56], [0, deck + 0.55, half], 0.016)
  return m
}

// A boat-shaped stepped hull, high tapered wings with four radial engine
// nacelles and braced wing floats distinguish the Sunderland from a landplane.
function sunderland(site: (typeof wrecks)[number]) {
  const m = new Yard()
  const silver = 0xaeb4a8,
    green = 0x506458
  const stations = [
    [-13, 0.18, 2.72, 3.53],
    [-10, 0.59, 2.13, 3.87],
    [-6, 1.02, 1.28, 4.02],
    [-2.4, 1.42, 0.66, 4.29],
    [-2.3, 1.42, 0.1, 4.29],
    [1, 1.54, 0, 4.48],
    [5.42, 1.52, 0.14, 4.37],
  ]
  m.skin(
    stations.map(([z, w, b, t]) => [
      [0, b, z],
      [-w, b + (t - b) * 0.24, z],
      [-w * 0.95, t - 0.66, z],
      [-w * 0.61, t - 0.14, z],
      [0, t, z],
      [w * 0.61, t - 0.14, z],
      [w * 0.95, t - 0.66, z],
      [w, b + (t - b) * 0.24, z],
    ]),
    (_, j) => (j === 0 || j === 7 ? iron : j === 1 || j === 6 ? silver : green),
  )
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -5.5 + 1.53 * i,
        w = 1.53 - Math.max(0, -z - 2) * 0.128 - Math.max(0, z - 5) * 0.072
      m.rod(dark, [(w - 0.24) * s, 2.8, z], [s * w, 2.8, z], 0.215)
    }
    for (const tail of [false, true]) {
      const spread = tail ? 6.4 : site.beam / 2
      m.skin(
        [0, 0.36, 0.64, 0.91, 0.98, 1].map((f) => {
          const x = f * spread * s,
            y = (tail ? 3.57 : 3.88) + f * 0.45
          const z = (tail ? -10.84 : 2.36) - f * (tail ? 0.59 : 2.8)
          const chord = (tail ? 3.6 : 6.57) * (1 - 0.54 * f) * (f === 1 ? 0.24 : 1)
          return [
            [x, y, z + chord * 0.5],
            [x, y + chord * 0.085, z + chord * 0.29],
            [x, y + chord * 0.079, z - 0.18 * chord],
            [x, y, z - chord * 0.5],
            [x, y - chord * 0.066, z - 0.04 * chord],
            [x, y - chord * 0.051, z + chord * 0.38],
          ]
        }),
        (_, j) => (j < 3 ? green : grey),
      )
    }
    for (const offset of [4.1, 8.55]) {
      const x = offset * s,
        z = 6.02 - offset * 0.23,
        y = 3.94
      m.rod(grey, [x, y, z - 3.4], [x, y, z], 0.86, true)
      m.rod(iron, [x, y, z], [x, y, z + 0.28], 0.88)
      m.rod(dark, [x, y, z + 0.28], [x, y, z + 0.32], 0.72)
      for (let j = 0; j < 9; j++) {
        const angle = (j * Math.PI * 2) / 9
        m.rod(
          iron,
          [x, y, z + 0.34],
          [x + 0.61 * Math.sin(angle), y + 0.61 * Math.cos(angle), z + 0.34],
          0.11,
        )
      }
      m.rod(grey, [x, y, z + 0.3], [x, y, z + 0.83], 0.28)
      for (let i = 0; i < 3; i++) {
        if (s < 0 && i === 1 && offset > 5) continue
        const a = 2.094 * i + offset
        const blade = new T.SphereGeometry(1, 8, 6).scale(0.149, 0.97, 0.063).rotateZ(-a)
        m.part(blade, iron, [x + 0.88 * Math.sin(a), y + 0.88 * Math.cos(a), z + 0.56])
      }
    }
    for (const v of [-1, 1])
      m.rod(grey, [s * 13.2, 4.16, v * 1.06], [s * 13.7, 1.32, v * 0.74], 0.085, true)
    m.part(new T.SphereGeometry(1, 14, 8).scale(0.48, 0.56, 2.14), grey, [s * 13.7, 1.16, 0], true)
  }
  m.skin(
    [
      [-8, 4.06],
      [-11.63, 8.21],
      [-12.72, 8.19],
      [-12.95, 3.14],
    ].map(([z, y]) => [
      [-0.13, 3.2, z],
      [0.13, 3.2, z],
      [0.09, y, z],
      [-0.09, y, z],
    ]),
    () => green,
  )
  return m
}

// Broken frames, ceiling planks and keelson. Boatbuilders used closely spaced
// double ribs on the schooner, and a much lighter frame on the merchantman.
function timbers(site: (typeof wrecks)[number]) {
  const m = new Yard(),
    rng = randomSequence(883)
  const { length, beam, id } = site
  const inverted = id === 'alpena'
  const frames = Math.floor(length / 0.63)
  const frame = (i: number, t: number): Point => {
    const u = (2 * i) / frames - 1,
      w = Math.sqrt(Math.max(0, 1 - u * u))
    const y = (inverted ? 2.65 * (1 - t * t) : 1.92 * t ** 4) * w
    return [beam * 0.5 * t * w, 0.48 + y, u * length * 0.5]
  }
  for (let i = 0; i < frames; i++) {
    for (let k = -8; k < 8; k++) {
      const a = k / 8,
        b = a + 0.117
      const exposed = inverted ? i < 6 && Math.abs(k) < 5 : Math.abs(k) > 4
      if (exposed || rng() < (inverted ? 0.06 : 0.17)) continue
      m.panel(
        frame(i, a),
        frame(i, b),
        frame(i + 1, b),
        frame(i + 1, a),
        rng() > 0.55 ? timber : 0x53392a,
      )
    }
    for (const side of [-1, 1]) {
      const end = rng() > 0.19 ? 4 : 3
      for (let k = 0; k < end; k++) {
        m.rod(0x634331, frame(i, (side * k) / 4), frame(i, (side * (k + 1)) / 4), 0.09, true)
      }
    }
  }
  if (inverted) {
    m.rod(iron, [0, 1.46, -10.9], [0, 1.46, -4], 0.16, true)
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + 0.46
      m.part(
        new T.SphereGeometry(1, 10, 6).scale(0.29, 0.72, 0.065).rotateY(0.56).rotateZ(-a),
        0x867449,
        [0.66 * Math.sin(a), 1.46 + 0.66 * Math.cos(a), -9.7],
        true,
      )
    }
  } else {
    m.box(timber, 0, 0.61, 0, 0.43, 0.48, length * 0.95, true)
    if (id === 'ishpeming') {
      for (const s of [-1, 1]) m.box(0x634028, 0.24 * s, 1.36, 0, 0.18, 1.88, 9.75, true)
      for (const z of [-15, -7, 12]) m.box(0x462f20, 0, 0.88, z, 1.25, 0.36, 1.38, true)
      for (let i = 0; i < 9; i++) m.box(iron, 0, 2.32, i - 4, 0.68, 0.08, 0.09)
    }
  }
  return m
}

function cargo(site: (typeof wrecks)[number]) {
  const m = site.id === 'kyrenia' ? timbers(site) : new Yard()
  const rng = randomSequence(734)
  if (site.id === 'kyrenia') {
    const pottery = new T.LatheGeometry(
      [
        [0, 0],
        [0.06, 0.09],
        [0.21, 0.45],
        [0.22, 0.53],
        [0.09, 0.65],
        [0.08, 0.79],
        [0.11, 0.8],
        [0.11, 0.84],
        [0.063, 0.84],
        [0.05, 0.68],
        [0, 0.6],
      ].map(([x, y]) => new T.Vector2(x, y)),
      10,
    )
    for (let i = 0; i < 98; i++) {
      const x = ((i % 7) - 3) * 0.45,
        z = (Math.floor(i / 7) - 7) * 0.52
      const y = 0.68 + 0.23 * rng() + 0.43 * (1 - Math.abs(x) / 1.5)
      const tilt = rng() - 0.5
      const clay = [0xbc6638, 0xd09c67, 0x90502c][i % 3]
      m.part(pottery.clone().rotateZ(tilt), clay, [x, y, z])
      for (const s of [-1, 1]) {
        const handle = new T.TorusGeometry(0.1, 0.022, 4, 8)
          .scale(0.83, 1.43, 1)
          .translate(s * 0.139, 0.65, 0)
        m.part(handle.rotateZ(tilt), clay, [x, y, z])
      }
    }
    m.box(0x713620, 0, 1.02, 0, 3, 0.76, 7, true)
  } else {
    // The four flared corners of an oxhide ingot.
    const outline = new T.Shape()
    outline.moveTo(-0.34, -0.25)
    for (const [x, z] of [
      [0, -0.17],
      [0.34, -0.25],
      [0.26, 0],
      [0.34, 0.25],
      [0, 0.17],
      [-0.34, 0.25],
      [-0.26, 0],
    ])
      outline.lineTo(x, z)
    const ingot = new T.ExtrudeGeometry(outline, { depth: 0.08, bevelEnabled: false }).rotateX(
      -Math.PI / 2,
    )
    // The cargo broke loose as the planking came apart. Taper the stack
    // toward the spill, leaving ribs and sections of cedar exposed.
    for (let i = -6; i <= 6; i++) {
      const z = i * 0.54,
        span = 2.26 - 0.021 * i * i
      for (const s of [-1, 1]) {
        const a: Point = [0, 0.39, z],
          b: Point = [s * span, 0.48, z + 0.08]
        m.rod(timber, a, b, 0.074, true)
        if (rng() > 0.29)
          m.rod(0x674629, b, [s * (span + 0.18), 0.73 + rng() * 0.89, z + 0.17], 0.068, true)
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        m.box(0x5c3c26, s * (1.6 + 0.13 * i), 0.48 + 0.084 * i, -1.38, 0.23, 0.11, 3.43, true)
    }
    for (let i = 0; i < 25; i++) {
      const x = ((i % 5) - 2) * 0.71,
        z = (Math.floor(i / 5) - 2) * 0.58
      const height = Math.max(1, Math.round(8 - 2.7 * Math.hypot(x - 0.27, z + 0.5) + 2 * rng()))
      for (let j = 0; j < height; j++) {
        const slip = 0.025 * j * (1 + z)
        m.part(
          ingot.clone().rotateY(rng() * 0.47),
          j % 2 ? 0x559785 : 0x84553a,
          [x + slip, 0.45 + j * 0.092, z],
          true,
        )
      }
    }
    // A line of stone anchors, brilliant blue glass ingots and two
    // handled jars distinguish the cargo even under a narrow light.
    for (let i = 0; i < 4; i++) {
      const x = -1.41 + i * 0.82
      const stone = new T.Shape()
      stone.moveTo(-0.36, 0)
      stone.lineTo(0.36, 0)
      stone.lineTo(0.19, 0.85)
      stone.lineTo(-0.17, 0.85)
      stone.closePath()
      const hole = new T.Path()
      hole.absarc(0, 0.64, 0.092, 0, Math.PI * 2, false)
      stone.holes.push(hole)
      m.part(
        new T.ExtrudeGeometry(stone, {
          depth: 0.17,
          bevelThickness: 0.014,
          bevelSize: 0.016,
          bevelSegments: 1,
        }).rotateX(i === 2 ? -0.4 : -1.25),
        0xb59971,
        [x, 0.43, -2.36],
        true,
      )
    }
    const jar = new T.LatheGeometry(
      [
        [0, 0],
        [0.15, 0.075],
        [0.276, 0.39],
        [0.25, 0.58],
        [0.11, 0.73],
        [0.12, 0.88],
        [0.075, 0.87],
        [0.063, 0.69],
        [0, 0.54],
      ].map(([x, y]) => new T.Vector2(x, y)),
      18,
    )
    for (const s of [-1, 1]) {
      m.part(jar.clone(), 0xcc854b, [s * 1.22, 0.38, 2.41], true)
      for (const k of [-1, 1])
        m.part(new T.TorusGeometry(0.115, 0.022, 6, 12).scale(0.82, 1.4, 1), 0xb87345, [
          s * 1.22 + k * 0.175,
          1.02,
          2.41,
        ])
    }
    for (let i = 0; i < 13; i++) {
      const x = ((i % 4) - 1.5) * 0.34,
        z = 1.72 + 0.31 * (Math.floor(i / 4) % 3)
      m.part(
        new T.CylinderGeometry(0.157, 0.12, 0.095, 12).rotateZ(rng() * 0.19),
        i % 3 ? 0x167498 : 0x19599b,
        [x, 0.42 + Math.floor(i / 12) * 0.1, z],
        true,
      )
    }
  }
  return m
}

function steamer() {
  const m = new Yard()
  for (let i = -14; i <= 14; i++) m.box(timber, 0, 0.41, i, 7.5 - 0.018 * i * i, 0.31, 0.35, true)
  for (const s of [-1, 1]) {
    m.box(iron, s * 1.2, 0.71, 0, 0.31, 0.37, 28, true)
    m.rod(oxide, [s * 1.21, 1.82, -3], [s * 1.21, 1.82, 2.8], 1.14, true)
    for (const z of [-2.8, -0.8, 1.2, 2.8])
      m.rod(iron, [s * 1.21, 1.82, z], [s * 1.21, 1.82, z + 0.1], 1.18)
    for (let j = 0; j < 19; j++) {
      const a = j * 2.4,
        r = 0.2 + 0.16 * Math.sqrt(j)
      const x = s * 1.21 + r * Math.cos(a),
        y = 1.82 + r * Math.sin(a)
      m.rod(dark, [x, y, 2.9], [x, y, 2.94], 0.104)
    }
    // Only part of one paddle rim remains above the sediment.
    for (let j = 0; j < 10; j++) {
      const a = -0.92 + j * 0.31
      const point = (a: number): Point => [
        4.2 + s * 0.62,
        1.27 + Math.cos(a) * 2.74,
        5 + Math.sin(a) * 2.74,
      ]
      m.rod(iron, [4.2 + s * 0.62, 1.27, 5], point(a), 0.069, true)
      m.rod(oxide, point(a), point(a + 0.31), 0.081, true)
      const [, y, z] = point(a)
      if (s === 1 && j % 3)
        m.part(new T.BoxGeometry(1.38, 0.11, 0.42).rotateX(a), timber, [4.2, y, z])
    }
  }
  m.rod(iron, [-3, 1.27, 5], [5, 1.27, 5], 0.19, true)
  return m
}

function skeleton() {
  const m = new Yard(),
    bone = 0xe5d8b1
  for (let i = 0; i < 37; i++) {
    const t = i / 37,
      x = 0.42 * Math.sin(5 * (t - 0.35)),
      z = 2.94 - i * 0.233
    const r = 0.216 - 0.128 * t,
      y = 0.365 + 0.036 * Math.sin(i * 0.53)
    m.rod(bone, [x, y, z], [x, y, z + 0.195], r, true)
    m.rod(bone, [x, y, z], [x, y + 0.2 + 2 * r, z - 0.12], r * 0.38)
    if (i >= 15) continue
    for (const s of [-1, 1]) {
      const arc = (a: number): Point => [
        x + s * Math.sin(a) * (1.43 - 0.046 * i),
        y + (1 - Math.cos(a)) * (0.63 + s * 0.16 + 0.08 * Math.sin(i)),
        z - a * 0.13,
      ]
      for (let j = 0; j < 8; j++) m.rod(bone, arc(j * 0.33), arc(j * 0.33 + 0.33), 0.05, true)
    }
  }
  // Tufts of bone-eating worms colonise the exposed vertebrae.
  const rng = randomSequence(354)
  for (let i = 0; i < 114; i++) {
    const j = Math.floor(rng() * 34),
      t = j / 37
    const x = 0.42 * Math.sin(5 * (t - 0.35)) + 0.21 * (rng() - 0.5),
      z = 3.02 - j * 0.233
    const y = 0.32 + 0.036 * Math.sin(j * 0.53) + 0.216 - 0.128 * t
    const tip: Point = [x + rng() * 0.052, y + 0.048 + rng() * 0.089, z + 0.05]
    m.rod(0xbf8863, [x, y, z], tip, 0.012)
    m.part(new T.ConeGeometry(0.026, 0.066, 5).rotateX(Math.PI), i % 2 ? 0xc33934 : 0xf07757, tip)
  }
  m.part(new T.SphereGeometry(1, 10, 6).scale(0.88, 0.59, 0.84), bone, [0, 0.81, 3.82], true)
  for (const s of [-1, 1]) {
    m.rod(bone, [s * 0.68, 0.85, 3.77], [0.09 * s, 0.54, 6.45], 0.159, true)
    m.rod(bone, [s * 0.79, 0.42, 3.56], [s * 1.01, 0.47, 4.96], 0.105)
    m.rod(bone, [s * 1.01, 0.47, 4.96], [0.14 * s, 0.48, 6.44], 0.094)
  }
  return m
}

function chimneys() {
  const m = new Yard(),
    rng = randomSequence(667)
  for (let i = 0; i < 39; i++) {
    const a = i * 2.4,
      r = 0.39 * Math.sqrt(i)
    const height = i ? (0.52 + rng()) * (4 - r) : 6.7
    const shape = new T.CylinderGeometry(0.093, 0.34 + rng() * 0.17, height, 8, 9, false)
    const p = shape.getAttribute('position')
    for (let j = 0; j < p.count; j++) {
      const y = p.getY(j),
        noise = 1 + 0.21 * Math.sin(11 * y + i) + 0.11 * Math.sin(p.getZ(j) * 42 + y)
      p.setXYZ(
        j,
        p.getX(j) * noise + 0.14 * Math.cos(y + i),
        y,
        p.getZ(j) * noise + 0.074 * Math.sin(y * 3),
      )
    }
    m.part(
      shape,
      i % 3 ? 0xe2d7b9 : 0xb89969,
      [r * Math.sin(a), height / 2 + 0.25, r * Math.cos(a)],
      true,
    )
  }
  // Pale terraces and orange microbial films around the vent field.
  for (let j = 0; j < 48; j++) {
    const a = 2.4 * j,
      r = 1.7 + 1.92 * rng()
    const t = rng(),
      x = r * Math.cos(a),
      z = r * Math.sin(a)
    const h = 0.21 + 0.87 * (3.7 - r)
    for (let k = 0; k < 3; k++) {
      m.part(
        new T.IcosahedronGeometry(1, 1)
          .scale(0.52 - 0.09 * k, 0.24, 0.39 - 0.04 * k)
          .rotateY(a + k * 0.37),
        k === 2 ? (t > 0.56 ? 0xe39847 : 0xf1edcd) : 0x957d62,
        [x, h * (k + 1) * 0.29 + 0.16, z],
        k === 1,
      )
    }
  }
  return m
}

// The San Andrés canoe is short and broad, hollowed from one log.
function dugout() {
  const m = new Yard()
  const sections: Point[][] = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 12 - 1,
      z = t * 0.8
    const w = 0.4 * (1 - 0.45 * t ** 4)
    const rim = 0.66 + 0.078 * t ** 4 + 0.014 * Math.sin(13 * t)
    const h = 0.28 + 0.21 * t ** 6
    const bed = Math.min(rim - 0.006, h + 0.087 + 0.3 * t ** 10)
    sections.push([
      [-w, rim, z],
      [-w * 0.94, h + 0.13, z],
      [-w * 0.61, h, z],
      [w * 0.61, h, z],
      [w * 0.94, h + 0.13, z],
      [w, rim, z],
      [w - 0.06, rim - 0.019, z],
      [w * 0.61, bed, z],
      [-w * 0.61, bed, z],
      [-w + 0.06, rim - 0.019, z],
    ])
  }
  m.skin(sections, (i, j) =>
    j === 5 || j === 9 ? 0xa57246 : j === 7 ? 0x50341f : i % 3 ? 0x77462a : 0x70462b,
  )
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = side * (0.131 + 0.015 * i)
      m.rod(0x382719, [x, 0.38, -0.32], [x + 0.011, 0.385, 0.26 + i * 0.05], 0.005)
    }
  // Two worn paddles, a broken blade and the remains of the landing.
  for (const s of [-1, 1]) {
    m.rod(timber, [s * 0.57, 0.46, -0.73], [s * 0.82, 0.4, 0.68], 0.026, true)
    m.part(new T.SphereGeometry(1, 10, 5).scale(0.117, 0.03, 0.29).rotateY(s * 0.2), 0xa66128, [
      s * 0.83,
      0.4,
      0.72,
    ])
    m.rod(0x644029, [s * 1.34, 0.21, -0.92], [s * 1.39, 1.25, -0.78], 0.093, true)
  }
  for (let j = 0; j < 5; j++)
    m.part(
      new T.BoxGeometry(2.87, 0.079, 0.21).rotateY(0.035 * j),
      j % 2 ? 0x573627 : 0x775439,
      [0.04 * j, 0.68, -1.13 - 0.267 * j],
      true,
    )
  return m
}

function build(site: (typeof wrecks)[number]) {
  switch (site.id) {
    case 'thunderhawk':
      return new Yard()
    case 'titanic':
      return titanic()
    case 'blucher':
      return blucher()
    case 'oriskany':
      return oriskany()
    case 'sunderland':
      return sunderland(site)
    case 'kystbas':
    case 'kraft':
      return ship(site, site.id === 'kraft')
    case 'alpena':
    case 'ishpeming':
      return timbers(site)
    case 'uluburun':
    case 'kyrenia':
      return cargo(site)
    case 'marine':
      return steamer()
    case 'whale':
      return skeleton()
    case 'vents':
      return chimneys()
    case 'locomotives':
      return locomotives()
    case 'aquarius':
      return reefBase()
    case 'curon':
      return campanile()
    case 'canoe':
      return dugout()
    case 'fossil':
      return gomphothere()
    case 'alvin':
      return submersible()
    case 'heracleion':
      return temple()
  }
}

export function createWrecks(
  scene: T.Object3D,
  material: T.Material,
  contacts: WreckContacts,
  airframe = material,
  mineral = airframe,
) {
  const rng = randomSequence(122)
  return wrecks.map((site) => {
    const yard = build(site)
    // Small encrustations follow the skin, clustered along seams and rails.
    const count = yard.solid.length / 3
    for (let j = 0; count && j < (site.id === 'canoe' ? 0 : site.length > 10 ? 165 : 18); j++) {
      const k = 3 * Math.floor(rng() * count)
      const r = 0.025 + rng() * 0.078
      if (yard.solid[k + 1] + site.y > 0) continue
      yard.part(new T.IcosahedronGeometry(r, 0), j % 3 ? 0x80694a : 0xc5ad87, [
        yard.solid[k] + rng() * 0.18 - 0.09,
        yard.solid[k + 1] + rng() * 0.18 - 0.09,
        yard.solid[k + 2] + rng() * 0.18 - 0.09,
      ])
    }
    const finish = ['vents', 'whale', 'fossil', 'curon', 'heracleion'].includes(site.id)
      ? mineral
      : ['sunderland', 'alvin', 'aquarius', 'canoe', 'kyrenia', 'uluburun'].includes(site.id)
        ? airframe
        : material
    const surveyStart = yard.vertices.length / 3
    const survey =
      site.id === 'sunderland'
        ? surveyHulls.sund
        : site.id === 'thunderhawk'
          ? surveyHulls.th
          : undefined
    if (survey) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(survey.p, 3))
      g.setIndex(survey.i)
      yard.part(g.scale(0.001, 0.001, 0.001), 0x817864, [0, 0, 0], true)
    }
    const mesh = new T.Mesh(yard.finish(contacts, site), finish)
    mesh.userData.surveyStart = surveyStart
    mesh.geometry.computeBoundingBox()
    mesh.geometry.computeBoundingSphere()
    mesh.name = site.name
    scene.add(mesh)
    return mesh
  })
}
