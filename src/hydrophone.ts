// A short looping noise bed represents water and propeller wash. The
// thruster fundamental follows actual motor demand, so backing off lets
// the pilot listen for animals, reef crackle and hull noises.
export function createHydrophone(ctx: AudioContext) {
  const bus = ctx.createGain()
  bus.gain.value = 0
  bus.connect(ctx.destination)

  const bed = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = bed.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
  const noise = ctx.createBufferSource()
  noise.buffer = bed
  noise.loop = true
  const flow = ctx.createBiquadFilter()
  flow.type = 'lowpass'
  flow.frequency.value = 130
  const wash = ctx.createGain()
  wash.gain.value = 0.18
  noise.connect(flow).connect(wash).connect(bus)
  noise.start()

  const shaft = ctx.createOscillator()
  const motor = ctx.createGain()
  motor.gain.value = 0
  shaft.type = 'triangle'
  shaft.connect(motor).connect(bus)
  shaft.start()

  // Slightly detuned partials on the same envelope give a distant call
  // or the resonance of a steel plate without loading audio samples.
  function call(
    hz: number,
    peak: number,
    end: number,
    length: number,
    volume: number,
    pan: number,
  ) {
    const t = ctx.currentTime
    const spread = ctx.createStereoPanner()
    spread.pan.value = pan
    spread.connect(bus)
    for (const k of [1, 2.01, 2.998]) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.frequency.setValueAtTime(hz * k, t)
      osc.frequency.exponentialRampToValueAtTime(peak * k, t + length * 0.37)
      osc.frequency.exponentialRampToValueAtTime(end * k, t + length)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(volume / (k * k), t + length * 0.23)
      env.gain.exponentialRampToValueAtTime(0.00001, t + length)
      osc.connect(env).connect(spread)
      osc.start(t)
      osc.stop(t + length)
    }
  }

  let nextCall = 0,
    nextGroan = 0,
    nextShip = 65,
    nextSnap = 0
  function update(depth: number, effort: number, whale: number, shelf: number, wreck: number) {
    const now = ctx.currentTime
    const rpm = Math.sqrt(Math.min(1, Math.max(0, effort * 0.01)))
    shaft.frequency.setTargetAtTime(49 + rpm * 126, now, 0.12)
    motor.gain.setTargetAtTime(0.036 * rpm, now, 0.1)
    wash.gain.setTargetAtTime(0.13 + rpm * 0.22, now, 0.18)
    flow.frequency.setTargetAtTime(95 + 165 * Math.exp(-depth * 0.077) + rpm * 485, now, 0.16)
    if (whale > 0.08 && now >= nextCall) {
      call(154, 247 + 32 * Math.random(), 89, 4.2, 0.055 * whale, 0.28)
      nextCall = now + 13 + 20 * Math.random()
    }
    if (wreck > 0.4 && now >= nextGroan) {
      call(63, 79, 57, 2.8, 0.028 * wreck, -0.34)
      nextGroan = now + 19 + 24 * Math.random()
    }
    // Two nearly equal fundamentals beat at blade-passage frequency as
    // a distant vessel passes through open water above the ROV.
    if (depth < 25 && wreck < 0.2 && now >= nextShip) {
      call(53, 54.7, 51, 14, 0.012, -0.48)
      call(55.6, 57.3, 53.6, 14, 0.012, 0.36)
      nextShip = now + 100 + 135 * Math.random()
    }
    if (shelf > 0.35 && now >= nextSnap) {
      const snap = ctx.createBufferSource()
      snap.buffer = bed
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.random() * 2 - 1
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.033 * shelf, now)
      env.gain.exponentialRampToValueAtTime(0.00001, now + 0.014)
      snap.connect(env).connect(pan).connect(bus)
      snap.start(now, Math.random() * 2, 0.015)
      nextSnap = now + 0.14 + Math.random() ** 2 * 1.6
    }
  }
  function failure(flooded: boolean) {
    call(121, 70, 32, 1.4, 0.105, 0)
    if (!flooded) return
    call(920, 340, 105, 0.19, 0.09, 0.25)
    const rush = ctx.createBufferSource()
    rush.buffer = bed
    const env = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    const t = ctx.currentTime
    env.gain.setValueAtTime(0.42, t)
    env.gain.exponentialRampToValueAtTime(0.001, t + 2.6)
    filter.frequency.setValueAtTime(6100, t)
    filter.frequency.exponentialRampToValueAtTime(240, t + 0.89)
    rush.connect(filter).connect(env).connect(bus)
    rush.start(t)
  }
  return { update, failure, gain: bus.gain }
}
