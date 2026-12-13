// "Sounding" — 32 bars in D minor. Each chord is bass followed by the four
// inner voices. Keep the upper extensions ringing across changes of bass.
const beat = 60 / 74
const chords = {
  Dm9: [38, 53, 57, 60, 64],
  Bbmaj9: [34, 53, 57, 60, 62],
  F_A: [33, 53, 55, 60, 65],
  C6:  [36, 52, 55, 57, 62],
  Gm9: [31, 53, 58, 62, 69],
  Am7: [33, 52, 55, 60, 64],
  Fadd9:  [41, 53, 57, 60, 67],
  Ebmaj9: [39, 55, 58, 62, 65],
  A7:  [33, 52, 55, 61, 64],
}
const { Dm9, Bbmaj9, F_A, C6, Gm9, Am7, Fadd9, Ebmaj9, A7 } = chords
const progression = [
  Dm9, Bbmaj9, F_A, C6, Gm9, Bbmaj9, Dm9, Am7,
  Dm9, Bbmaj9, Fadd9, C6, Gm9, Am7, Bbmaj9, C6,
  Ebmaj9, Bbmaj9, Gm9, Dm9, Ebmaj9, Fadd9, Gm9, A7,
  Dm9, F_A, Bbmaj9, C6, Gm9, Bbmaj9, Am7, Dm9,
]

// [offset in beats, MIDI note, sustain in beats]. The answer to the falling
// opening phrase arrives an octave lower in the bridge.
type Note = [number, number, number]
const phrases: Note[][] = [
  [[0.5, 76, 0.65], [1.25, 77, 0.4], [1.75, 72, 1.7]],
  [[0.25, 69, 1.7], [2.5, 65, 0.65], [3.25, 67, 0.6]],
  [[0, 69, 2.6], [3, 72, 0.6]],
  [[0, 67, 2.4]],
  [[0.75, 65, 0.65], [1.5, 69, 0.8], [2.5, 70, 0.8], [3.5, 74, 1.3]],
  [[1, 72, 0.7], [2, 69, 1.4]],
  [[0, 65, 0.65], [0.75, 64, 0.45], [1.25, 62, 2.1]],
  [[2.5, 64, 0.7], [3.25, 69, 0.55]],
  [[0, 74, 1.7], [2, 72, 0.65], [2.75, 69, 1]],
  [[0.5, 65, 1.7], [2.5, 70, 0.7], [3.25, 72, 0.6]],
  [[0, 77, 2], [2.5, 76, 0.45], [3, 72, 0.7]],
  [[0, 74, 1.35], [1.5, 67, 1.4]],
  [[0, 70, 1], [1.25, 69, 0.55], [2, 65, 1.7]],
  [[0.5, 64, 1], [1.75, 67, 0.55], [2.5, 69, 1]],
  [[0, 72, 1.3], [1.5, 74, 1.4]],
  [[0.5, 67, 1.4]],
  [[0, 67, 1.7], [2.5, 65, 1.2]],
  [[0, 62, 2.3], [3.5, 60, 0.5]],
  [[0, 58, 1.6], [2, 62, 0.8], [3, 65, 1.4]],
  [[1, 64, 1], [2.25, 62, 1.5]],
  [[0.5, 63, 1.6], [2.5, 67, 0.7], [3.25, 70, 0.55]],
  [[0, 72, 2.7]],
  [[0, 70, 0.7], [0.75, 69, 0.7], [1.5, 67, 1.8]],
  [[0, 64, 1.8], [2.5, 61, 1.2]],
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
  const echo = ctx.createDelay()
  echo.delayTime.value = beat * 0.75
  const repeat = ctx.createGain()
  repeat.gain.value = 0.28
  const right = ctx.createStereoPanner()
  right.pan.value = 0.54
  keys.connect(echo).connect(repeat).connect(right).connect(tone)
  repeat.connect(echo)
  repeat.connect(room)

  const wave = (...partials: number[]) => ctx.createPeriodicWave(
    new Float32Array(partials.length + 1), new Float32Array([0, ...partials]),
  )
  const strings = wave(1, .44, .22, .13, .08, .045, .02)
  const piano = wave(1, .31, .09, .045, .014)
  const bell = wave(.12, 1, .26, .015, .28, .08, .023)
  const bass = wave(1, .42, .16, .075)

  function voice(time: number, note: number, sound: PeriodicWave, volume: number,
    attack: number, decay: number, pan: number, bus: AudioNode, cents = 0) {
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
      voice(at(i * .051), note, strings, .067, .82, 5.7, side * .59, keys, side * 4)
    })
    voice(start, root, bass, .125, .18, 5.2, 0, tone)
    const phrase = index < 24 ? phrases[index] : phrases[index - 24]
    if (!cadence) {
      for (const [offset, note, length] of phrase) {
        const when = at(offset)
        const volume = .095 + .024 * Math.min(1, length)
        voice(when, note, piano, volume, .033, .65 + length * 1.22, -.18, keys)
        voice(when, note, bell, .026, .009, .39, -.24, keys)
      }
    }
    if (index > 1 && !bridge && index < 31) {
      // Syncopated glass counterline. Leave the downbeat open for the bass.
      const pattern = index % 2 ? [2, 1, 3, 2] : [0, 2, 1, 3]
      const offsets = index % 2 ? [.75, 1.52, 2.25, 3.5] : [.5, 1.25, 2.52, 3]
      offsets.forEach((offset, i) => {
        voice(at(offset), harmony[pattern[i]], bell, .035, .019, 1.13, .36, keys)
      })
    }
    if (index >= 4 && index < 30 && !bridge) {
      for (const offset of index % 2 ? [0, 1.75, 3.5] : [0, 2.5]) {
        const when = at(offset)
        const kick = ctx.createOscillator()
        const env = ctx.createGain()
        kick.frequency.setValueAtTime(106, when)
        kick.frequency.exponentialRampToValueAtTime(47, when + .105)
        env.gain.setValueAtTime(0, when)
        env.gain.linearRampToValueAtTime(offset ? .085 : .15, when + .009)
        env.gain.exponentialRampToValueAtTime(.0001, when + .48)
        kick.connect(env).connect(rhythm)
        kick.start(when)
        kick.stop(when + .5)
      }
    }
  }

  let index = 0
  let next = ctx.currentTime + .04
  function schedule() {
    if (next > ctx.currentTime + .55) return
    next = Math.max(ctx.currentTime + .035, next)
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
      samples[i] = (Math.random()*2-1) * Math.min(1,t*55) * Math.exp(-t*2.75)
    }
    const splash = ctx.createBufferSource()
    splash.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.frequency.setValueAtTime(5400, start)
    filter.frequency.exponentialRampToValueAtTime(145, start + .61)
    splash.connect(filter).connect(tone)
    splash.start()
    voice(start, 31, bass, .28, .025, 1.3, 0, keys)
    for (let i = 0; i < 31; i++) {
      voice(start+.16+Math.random()*1.26, 54+Math.random()*31, bell, .013, .004, .1, Math.sin(i), keys)
    }
  }
  function chime(found: number, total: number) {
    const notes = found === total ? [62,69,76,77,81,88] : [62,69,74+(found%5)*2]
    notes.forEach((n,i) => voice(ctx.currentTime+i*.16, n, bell, .13, .012, 2.1, 0, keys))
  }
  return { master, tone, rhythm, schedule, plunge, chime }
}

export function createMusic() {
  // Build the reverb and instrument graph during loading. Starting them
  // in the first pointer handler would block the opening camera move.
  let ctx: AudioContext | undefined
  let track: ReturnType<typeof score> | undefined
  try {
    ctx = new AudioContext({ latencyHint: 'playback' })
    if (ctx.state === 'running') void ctx.suspend().catch(() => {})
    track = score(ctx)
  } catch {
    // WebGL can still run on devices without an available audio output.
  }
  let unlocked = false
  let playing: boolean | undefined
  let wanted = true
  let timer = 0, stopTimer = 0
  let lastMix = -1

  function sync() {
    if (!unlocked || !ctx || !track) return
    const active = wanted && !document.hidden
    if (active === playing) return
    playing = active
    window.clearTimeout(stopTimer)
    window.clearInterval(timer)
    track.master.gain.setTargetAtTime(active ? .82 : 0, ctx.currentTime, active ? .22 : .025)
    if (active) {
      void ctx.resume().catch(() => {})
      track.schedule()
      timer = window.setInterval(track.schedule, 175)
    } else {
      stopTimer = window.setTimeout(() => { void ctx?.suspend().catch(() => {}) }, 160)
    }
  }

  document.addEventListener('visibilitychange', sync)
  return {
    plunge() { if (playing) track?.plunge() },
    chime(found: number, total: number) { if (playing) track?.chime(found,total) },
    unlock() {
      if (!unlocked) {
        unlocked = true
        sync()
      } else if (playing && ctx?.state === 'suspended') {
        void ctx.resume().catch(() => {})
      }
    },
    update(enabled: boolean, paused: boolean, depth: number, effort: number) {
      wanted = enabled && !paused
      sync()
      if (!ctx || !track || !playing || ctx.currentTime - lastMix < .25) return
      lastMix = ctx.currentTime
      track.tone.frequency.setTargetAtTime(3900 - Math.min(10, depth) * 220, lastMix, .85)
      track.rhythm.gain.setTargetAtTime(.45 + .005 * effort, lastMix, .4)
    },
  }
}
