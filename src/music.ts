import { createHydrophone } from './hydrophone.ts'
import { MathUtils } from 'three'
import { cover, floorAt, heightAt, wreckBed, wrecks } from './terrain.ts'

type Position = { x: number; y: number; z: number }
const { smoothstep } = MathUtils

// Continuous weights let the shelf fall away under the ROV before the
// bass takes over at depth. A wreck far below the camera stays silent.
export function scoreMix({ x, y, z }: Position) {
  // A shaft of daylight is still part of the chamber. Keep the score
  // continuous while piloting under a skylight or surfacing through it.
  const cave = Math.max(0, heightAt(cover, x, z)) * smoothstep(-y, 1, 5)
  let site = 0
  for (const s of wrecks) {
    const dx = x - s.x,
      dz = z - s.z
    const c = Math.cos(s.yaw),
      t = Math.sin(s.yaw)
    const across = Math.max(0, Math.abs(dx * c - dz * t) - s.beam / 2)
    const along = dx * t + dz * c
    const end = Math.max(0, Math.abs(along) - s.length / 2)
    const height = s.id === 'oriskany' ? 27 : s.id === 'titanic' ? 17 : s.id === 'blucher' ? 19 : 5
    const gap = Math.hypot(across, end, Math.max(0, y - wreckBed(s, along) - height))
    site = Math.max(site, 1 - smoothstep(gap, 3, 18))
  }
  const wreck = site * (1 - cave)
  const water = 1 - cave - wreck
  const deep = smoothstep(-y, 17, 52)
  const shelf = (1 - smoothstep(-floorAt(x, z), 14, 35)) * (1 - deep)
  return { cave, wreck, deep: deep * water, shelf: shelf * water, open: (1 - deep - shelf) * water }
}

// "Sounding" — 32 bars in D minor. Each chord is bass followed by the four
// inner voices. Keep the upper extensions ringing across changes of bass.
const beat = 60 / 74
const chords = {
  Dm9: [38, 53, 57, 60, 64],
  Bbmaj9: [34, 53, 57, 60, 62],
  F_A: [33, 53, 55, 60, 65],
  C6: [36, 52, 55, 57, 62],
  Gm9: [31, 53, 58, 62, 69],
  Am7: [33, 52, 55, 60, 64],
  Fadd9: [41, 53, 57, 60, 67],
  Ebmaj9: [39, 55, 58, 62, 65],
  A7: [33, 52, 55, 61, 64],
}
const { Dm9, Bbmaj9, F_A, C6, Gm9, Am7, Fadd9, Ebmaj9, A7 } = chords
const progression = [
  Dm9,
  Bbmaj9,
  F_A,
  C6,
  Gm9,
  Bbmaj9,
  Dm9,
  Am7,
  Dm9,
  Bbmaj9,
  Fadd9,
  C6,
  Gm9,
  Am7,
  Bbmaj9,
  C6,
  Ebmaj9,
  Bbmaj9,
  Gm9,
  Dm9,
  Ebmaj9,
  Fadd9,
  Gm9,
  A7,
  Dm9,
  F_A,
  Bbmaj9,
  C6,
  Gm9,
  Bbmaj9,
  Am7,
  Dm9,
]

// [offset in beats, MIDI note, sustain in beats]. The answer to the falling
// opening phrase arrives an octave lower in the bridge.
type Note = [number, number, number]
const phrases: Note[][] = [
  [
    [0.5, 76, 0.65],
    [1.25, 77, 0.4],
    [1.75, 72, 1.7],
  ],
  [
    [0.25, 69, 1.7],
    [2.5, 65, 0.65],
    [3.25, 67, 0.6],
  ],
  [
    [0, 69, 2.6],
    [3, 72, 0.6],
  ],
  [[0, 67, 2.4]],
  [
    [0.75, 65, 0.65],
    [1.5, 69, 0.8],
    [2.5, 70, 0.8],
    [3.5, 74, 1.3],
  ],
  [
    [1, 72, 0.7],
    [2, 69, 1.4],
  ],
  [
    [0, 65, 0.65],
    [0.75, 64, 0.45],
    [1.25, 62, 2.1],
  ],
  [
    [2.5, 64, 0.7],
    [3.25, 69, 0.55],
  ],
  [
    [0, 74, 1.7],
    [2, 72, 0.65],
    [2.75, 69, 1],
  ],
  [
    [0.5, 65, 1.7],
    [2.5, 70, 0.7],
    [3.25, 72, 0.6],
  ],
  [
    [0, 77, 2],
    [2.5, 76, 0.45],
    [3, 72, 0.7],
  ],
  [
    [0, 74, 1.35],
    [1.5, 67, 1.4],
  ],
  [
    [0, 70, 1],
    [1.25, 69, 0.55],
    [2, 65, 1.7],
  ],
  [
    [0.5, 64, 1],
    [1.75, 67, 0.55],
    [2.5, 69, 1],
  ],
  [
    [0, 72, 1.3],
    [1.5, 74, 1.4],
  ],
  [[0.5, 67, 1.4]],
  [
    [0, 67, 1.7],
    [2.5, 65, 1.2],
  ],
  [
    [0, 62, 2.3],
    [3.5, 60, 0.5],
  ],
  [
    [0, 58, 1.6],
    [2, 62, 0.8],
    [3, 65, 1.4],
  ],
  [
    [1, 64, 1],
    [2.25, 62, 1.5],
  ],
  [
    [0.5, 63, 1.6],
    [2.5, 67, 0.7],
    [3.25, 70, 0.55],
  ],
  [[0, 72, 2.7]],
  [
    [0, 70, 0.7],
    [0.75, 69, 0.7],
    [1.5, 67, 1.8],
  ],
  [
    [0, 64, 1.8],
    [2.5, 61, 1.2],
  ],
]

function score(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const tone = ctx.createBiquadFilter()
  tone.frequency.value = 2400
  tone.Q.value = -3
  tone.connect(master)
  const rhythm = ctx.createGain()
  rhythm.gain.value = 0.45
  rhythm.connect(tone)

  // Shared stereo tail, generated once. The two channels use different
  // reflections, so even a single unaccompanied key has a sense of space.
  const room = ctx.createConvolver()
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.8), ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = Math.floor(ctx.sampleRate * 0.026); i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4
    }
  }
  room.buffer = impulse
  const wet = ctx.createGain()
  wet.gain.value = 0.38
  room.connect(wet).connect(tone)
  const keys = ctx.createGain()
  keys.connect(tone)
  keys.connect(room)
  // All five parts share the same bar clock and reverb. Changing the
  // mix never cuts off an echo or restarts the phrase.
  function layer(level = 0) {
    const bus = ctx.createGain()
    bus.gain.value = level
    bus.connect(keys)
    return bus
  }
  const parts = { open: layer(1), shelf: layer(), wreck: layer(), cave: layer(), deep: layer() }
  const approach = layer()
  const hall = layer()
  const echo = ctx.createDelay()
  echo.delayTime.value = beat * 0.75
  const repeat = ctx.createGain()
  repeat.gain.value = 0.28
  const right = ctx.createStereoPanner()
  right.pan.value = 0.54
  keys.connect(echo).connect(repeat).connect(right).connect(tone)
  repeat.connect(echo)
  repeat.connect(room)

  const wave = (...partials: number[]) =>
    ctx.createPeriodicWave(
      new Float32Array(partials.length + 1),
      new Float32Array([0, ...partials]),
    )
  const strings = wave(1, 0.44, 0.22, 0.13, 0.08, 0.045, 0.02)
  const piano = wave(1, 0.31, 0.09, 0.045, 0.014)
  const bell = wave(0.12, 1, 0.26, 0.015, 0.28, 0.08, 0.023)
  const bass = wave(1, 0.42, 0.16, 0.075)

  function voice(
    time: number,
    note: number,
    sound: PeriodicWave,
    volume: number,
    attack: number,
    decay: number,
    pan: number,
    bus: AudioNode,
    cents = 0,
  ) {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(sound)
    osc.frequency.value = 440 * 2 ** ((note - 69 + cents / 100) / 12)
    const envelope = ctx.createGain()
    const gain = envelope.gain
    gain.setValueAtTime(0, time)
    gain.linearRampToValueAtTime(volume, time + attack)
    gain.setTargetAtTime(0, time + attack, decay / 4)
    const end = time + attack + decay
    gain.setValueAtTime(volume * Math.exp(-4), end)
    gain.linearRampToValueAtTime(0, end + 0.08)
    const placement = ctx.createStereoPanner()
    placement.pan.value = pan
    osc.connect(envelope).connect(placement).connect(bus)
    osc.start(time)
    osc.stop(end + 0.09)
  }

  function bar(index: number, start: number) {
    const [root, ...harmony] = progression[index]
    const bridge = index >= 16 && index < 24
    const cadence = index >= 28
    const at = (offset: number) => start + offset * beat
    harmony.forEach((note, i) => {
      const side = i % 2 === 0 ? -1 : 1
      voice(at(i * 0.051), note, strings, 0.067, 0.82, 5.7, side * 0.59, keys, side * 4)
    })
    voice(start, root, bass, 0.125, 0.18, 5.2, 0, tone)
    const phrase = index < 24 ? phrases[index] : phrases[index - 24]
    if (!cadence) {
      for (const [offset, note, length] of phrase) {
        const when = at(offset)
        const volume = 0.095 + 0.024 * Math.min(1, length)
        voice(when, note, piano, volume, 0.033, 0.65 + length * 1.22, -0.18, parts.open)
        voice(when, note, bell, 0.026, 0.009, 0.39, -0.24, parts.open)
      }
    }
    if (index > 1 && !bridge && index < 31) {
      // Syncopated glass counterline. Leave the downbeat open for the bass.
      const pattern = index % 2 ? [2, 1, 3, 2] : [0, 2, 1, 3]
      const offsets = index % 2 ? [0.75, 1.52, 2.25, 3.5] : [0.5, 1.25, 2.52, 3]
      offsets.forEach((offset, i) => {
        voice(at(offset), harmony[pattern[i]], bell, 0.035, 0.019, 1.13, 0.36, parts.open)
      })
    }
    // Sunlit shelves get a plucked, rising answer. In the caves a high
    // droplet rings across the stereo field, leaving space between calls.
    const run = index % 2 ? [3, 2, 0, 1, 2] : [0, 1, 3, 2, 3]
    for (const [i, offset] of [0, 0.5, 1.5, 2.25, 3].entries())
      voice(
        at(offset),
        harmony[run[i]] + 12,
        piano,
        0.087,
        0.014,
        1.15,
        i * 0.17 - 0.34,
        parts.shelf,
      )
    voice(at(0.5), harmony[2], bell, 0.098, 0.012, 3.5, -0.62, parts.cave)
    voice(
      at(index % 2 ? 2.75 : 2),
      harmony[index % 2 ? 0 : 3],
      bell,
      0.078,
      0.04,
      3.9,
      0.52,
      parts.cave,
      -6,
    )
    // A rising string chord blooms as the passage opens out over the
    // drop. Its upper notes linger while the bass falls away below it.
    voice(start, harmony[0], strings, 0.15, 1.48, 5.6, -0.52, hall, -5)
    voice(at(0.5), harmony[2], strings, 0.12, 1.36, 5, 0.46, hall, 5)
    voice(at(1.25), harmony[3] + 12, strings, 0.052, 1.15, 4.4, 0.18, hall)
    voice(at(2.5), harmony[1] + 12, bell, 0.043, 0.06, 3.7, -0.38, hall)
    // A slow, bowed duet over the wrecks and a pair of muffled pulses
    // under a rising low fifth in the trenches.
    voice(start, harmony[3] - 12, strings, 0.15, 0.63, 4, -0.35, parts.wreck, -4)
    voice(at(1.5), harmony[1], strings, 0.11, 0.54, 3.8, 0.33, parts.wreck, 5)
    voice(at(3), harmony[0], piano, 0.08, 0.025, 2.6, 0, parts.wreck)
    // Two bowed notes a semitone apart swell under the current chord
    // as a large animal passes, without restarting the score.
    voice(start, root + 12, strings, 0.105, 0.84, 4.8, -0.4, approach, -8)
    voice(at(0.25), root + 13, strings, 0.069, 1.22, 4.6, 0.4, approach, 6)
    voice(start, root + 7, bass, 0.105, 1.5, 4, 0.12, parts.deep)
    for (const offset of [0, 0.75, 2.5])
      voice(at(offset), root + 12, piano, 0.132, 0.038, 0.88, -0.12, parts.deep)
    if (index >= 4 && index < 30 && !bridge) {
      for (const offset of index % 2 ? [0, 1.75, 3.5] : [0, 2.5]) {
        const when = at(offset)
        const kick = ctx.createOscillator()
        const env = ctx.createGain()
        kick.frequency.setValueAtTime(106, when)
        kick.frequency.exponentialRampToValueAtTime(47, when + 0.105)
        env.gain.setValueAtTime(0, when)
        env.gain.linearRampToValueAtTime(offset ? 0.085 : 0.15, when + 0.009)
        env.gain.exponentialRampToValueAtTime(0.0001, when + 0.48)
        kick.connect(env).connect(rhythm)
        kick.start(when)
        kick.stop(when + 0.5)
      }
    }
  }

  let index = 0
  let next = ctx.currentTime + 0.04
  function schedule() {
    if (next > ctx.currentTime + 0.55) return
    next = Math.max(ctx.currentTime + 0.035, next)
    bar(index, next)
    index = (index + 1) % progression.length
    next += 4 * beat
  }
  function plunge() {
    const start = ctx.currentTime
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.85), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const t = i / ctx.sampleRate
      samples[i] = (Math.random() * 2 - 1) * Math.min(1, t * 55) * Math.exp(-t * 2.75)
    }
    const splash = ctx.createBufferSource()
    splash.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.frequency.setValueAtTime(5400, start)
    filter.frequency.exponentialRampToValueAtTime(145, start + 0.61)
    splash.connect(filter).connect(tone)
    splash.start()
    voice(start, 31, bass, 0.28, 0.025, 1.3, 0, keys)
    for (let i = 0; i < 31; i++) {
      voice(
        start + 0.16 + Math.random() * 1.26,
        54 + Math.random() * 31,
        bell,
        0.013,
        0.004,
        0.1,
        Math.sin(i),
        keys,
      )
    }
  }
  function chime(found: number, total: number, cavern: boolean) {
    const notes =
      found === total
        ? [62, 69, 76, 77, 81, 88]
        : cavern
          ? [50, 57, 65, 69, 76]
          : [62, 69, 74 + (found % 5) * 2]
    notes.forEach((n, i) => voice(ctx.currentTime + i * 0.16, n, bell, 0.13, 0.012, 2.1, 0, keys))
  }
  return { master, tone, rhythm, parts, hall, approach, schedule, plunge, chime }
}

export function createMusic() {
  // Build the reverb and instrument graph during loading. Starting them
  // in the first pointer handler would block the opening camera move.
  let ctx: AudioContext | undefined
  let track: ReturnType<typeof score> | undefined
  let hydrophone: ReturnType<typeof createHydrophone> | undefined
  try {
    ctx = new AudioContext({ latencyHint: 'playback' })
    if (ctx.state === 'running') void ctx.suspend().catch(() => {})
    track = score(ctx)
    hydrophone = createHydrophone(ctx)
  } catch {
    // WebGL can still run on devices without an available audio output.
  }
  let unlocked = false
  let playing: boolean | undefined
  let wanted = true
  let submerged = false,
    listening = false
  let timer = 0,
    stopTimer = 0
  let lastMix = -1,
    lastSound = -1

  function sync() {
    if (!unlocked || !ctx || !track) return
    const active = wanted && !document.hidden
    const audible = submerged && playback.sound && !document.hidden && !!hydrophone
    if (active === playing && audible === listening) return
    window.clearTimeout(stopTimer)
    if (playing !== active) {
      playing = active
      window.clearInterval(timer)
      track.master.gain.setTargetAtTime(active ? 0.82 : 0, ctx.currentTime, active ? 0.22 : 0.025)
      if (active) {
        track.schedule()
        timer = window.setInterval(track.schedule, 175)
      }
    }
    if (listening !== audible) {
      listening = audible
      hydrophone?.gain.setTargetAtTime(audible ? 0.78 : 0, ctx.currentTime, audible ? 0.22 : 0.025)
    }
    if (active || audible) {
      void ctx.resume().catch(() => {})
    } else {
      stopTimer = window.setTimeout(() => {
        void ctx?.suspend().catch(() => {})
      }, 160)
    }
  }

  document.addEventListener('visibilitychange', sync)
  const playback = {
    sound: true,
    whale: 0,
    failure(cause: 'battery' | 'pressure') {
      if (listening) hydrophone?.failure(cause === 'pressure')
    },
    plunge() {
      if (playing) track?.plunge()
    },
    chime(found: number, total: number, cavern = false) {
      if (playing) track?.chime(found, total, cavern)
    },
    unlock() {
      if (!unlocked) {
        unlocked = true
        sync()
      } else if ((playing || listening) && ctx?.state === 'suspended') {
        void ctx.resume().catch(() => {})
      }
    },
    update(
      enabled: boolean,
      paused: boolean,
      position: Position,
      effort: number,
      launch = false,
      proximity = 0,
      fade = 0,
    ) {
      wanted = enabled && !paused
      submerged = !paused && !launch && position.y < -0.02
      sync()
      if (!ctx || !track) return
      if (fade > 0) {
        if (playing) track.master.gain.setTargetAtTime(0.82 * (1 - fade), ctx.currentTime, 0.06)
        if (listening) hydrophone?.gain.setTargetAtTime(0.78 * (1 - fade), ctx.currentTime, 0.06)
      }
      const soundDue = listening && ctx.currentTime - lastSound >= 0.085
      const mixDue = playing && ctx.currentTime - lastMix >= 0.25
      if (!soundDue && !mixDue) return
      const mix = launch ? { open: 1, cave: 0, wreck: 0, deep: 0, shelf: 0 } : scoreMix(position)
      if (soundDue) {
        lastSound = ctx.currentTime
        hydrophone?.update(-position.y, effort, playback.whale, mix.shelf, mix.wreck)
      }
      if (!mixDue) return
      lastMix = ctx.currentTime
      for (const name of Object.keys(mix) as (keyof typeof mix)[])
        track.parts[name].gain.setTargetAtTime(mix[name], lastMix, 1.15)
      const distance = Math.hypot(position.x - 37, position.z + 5)
      const chamber =
        (1 - smoothstep(distance, 8, 19)) *
        smoothstep(-position.y, 3, 8) *
        (1 - smoothstep(-position.y, 19, 35))
      track.hall.gain.setTargetAtTime(launch ? 0 : chamber, lastMix, 1.2)
      track.approach.gain.setTargetAtTime(proximity, lastMix, 0.85)
      const depth = Math.max(0, -position.y)
      track.tone.frequency.setTargetAtTime(
        3900 - Math.min(10, depth) * 220 - 850 * mix.deep,
        lastMix,
        0.85,
      )
      track.rhythm.gain.setTargetAtTime(
        (0.45 + 0.005 * effort) * (1 - 0.86 * mix.cave - 0.65 * mix.deep),
        lastMix,
        0.85,
      )
    },
  }
  return playback
}
