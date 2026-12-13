import { Euler, Quaternion, Vector3 } from 'three'

import factory from './factory.json' with { type: 'json' }
import { tuningValues, type Tuning } from './tuning.ts'

type Bridge = {
  memory: WebAssembly.Memory
  _initialize(): void
  reset(): void
  parameters(): number
  abi_version(): number
  parameter_count(): number
  configure(): number
  inputs(): number
  channels(): number
  motors(): number
  attitude(): number
  target(): number
  target_depth(): number
  set_depth(depth: number): void
  command(depth: number, rate: number, stabilized: number, holding: number): void
  sample(ax: number, ay: number, az: number, gx: number, gy: number, gz: number): number
}

async function compileController() {
  const url = new URL('./controller.wasm', import.meta.url)
  const bytes =
    url.protocol === 'file:'
      ? process.getBuiltinModule('fs').readFileSync(url)
      : await (await fetch(url)).arrayBuffer()
  return WebAssembly.compile(bytes)
}

const module = await compileController().catch(
  (cause) => new Error('Could not load Pico controller', { cause }),
)

function instantiate() {
  if (module instanceof Error) throw module
  const { exports } = new WebAssembly.Instance(module, {
    wasi_snapshot_preview1: {
      random_get(offset: number, length: number) {
        crypto.getRandomValues(new Uint8Array(bridge.memory.buffer, offset, length))
        return 0
      },
    },
  })
  const bridge = exports as unknown as Bridge
  bridge._initialize()
  if (bridge.abi_version?.() !== 1) throw Error('Unsupported controller ABI')
  return bridge
}

const pressureAlpha = Math.exp(-0.05 / 0.1)

export class Controller {
  private readonly pico = instantiate()
  private readonly buffer = this.pico.memory.buffer
  private readonly direction = new Float32Array(this.buffer, this.pico.inputs(), 8)
  private readonly current = new Float32Array(this.buffer, this.pico.attitude(), 4)
  private readonly desired = new Float32Array(this.buffer, this.pico.target(), 4)
  readonly motors = new Uint16Array(this.buffer, this.pico.motors(), 8)
  private readonly channels = new Uint16Array(this.buffer, this.pico.channels(), 8)
  private readonly response = new Float32Array(6 * 8)
  readonly axes = new Float32Array(6)
  readonly attitude = new Euler(0, 0, 0, 'YXZ')
  readonly target = new Euler(0, 0, 0, 'YXZ')
  private readonly orientation = new Quaternion()
  private readonly up = new Vector3()
  depth = 0
  private rate = 0
  private ticks = 0
  private samples = 0
  work = 0

  private stepLimit = 2
  private pressureScale = 1
  constructor() {
    this.pico.reset()
    this.configure(factory)
  }

  configure(settings: Tuning) {
    const parameters = tuningValues(settings)
    if (parameters.length !== this.pico.parameter_count())
      throw Error('Controller settings layout mismatch')
    new Float32Array(this.buffer, this.pico.parameters(), parameters.length).set(parameters)
    if (!this.pico.configure()) throw Error('Invalid controller settings')

    const { identifiers, spinDirections } = settings.thrusterPinSetup
    this.response.fill(0)
    for (let axis = 0; axis < 6; axis++) {
      for (let input = 0; input < 8; input++) {
        if ((axis === 1 && input === 4) || (axis === 4 && input === 1)) continue
        for (let pin = 0; pin < 8; pin++) {
          this.response[axis * 8 + input] +=
            (factory.thrusterAllocation[pin][axis] *
              spinDirections[pin] *
              settings.thrusterAllocation[identifiers[pin]][input]) /
            4
        }
      }
    }
    this.stepLimit = settings.smoothingFactor > 1 / 60 ? 1 / (60 * settings.smoothingFactor) : 2
    this.pressureScale = settings.fluidType === 'freshwater' ? 1029 / 997 : 1
  }

  reset(depth: number) {
    this.depth = depth * this.pressureScale
    this.attitude.set(0, 0, 0)
    this.pico.reset()
    this.axes.fill(0)
    if (!this.pico.configure()) throw Error('Could not restore controller settings')
    this.target.set(0, 0, 0)
    this.ticks = this.samples = this.work = this.rate = 0
  }

  get targetDepth() {
    return this.ticks ? this.pico.target_depth() : this.depth
  }
  set targetDepth(depth: number) {
    this.pico.set_depth(depth)
  }

  tick(
    input: readonly number[],
    stabilized: boolean,
    holding: boolean,
    depth: number,
    inverse: Quaternion,
    gyro: Vector3,
  ) {
    depth *= this.pressureScale
    if (this.ticks % 6 === 0) {
      if (this.ticks > 0) {
        this.rate = pressureAlpha * this.rate + (1 - pressureAlpha) * (depth - this.depth) * 20
      }
      this.depth = depth
    }
    if (this.ticks % 2 === 0) {
      if (
        input.length > 8 ||
        !input.every((value) => Number.isFinite(value) && Math.abs(value) <= 1)
      ) {
        this.direction.fill(0)
      } else {
        for (let i = 0; i < 8; i++) {
          const delta = (input[i] ?? 0) - this.direction[i]
          this.direction[i] += Math.max(-this.stepLimit, Math.min(this.stepLimit, delta))
        }
      }
      this.pico.command(this.depth, this.rate, +stabilized, +holding)
    }

    const up = this.up.set(0, 9.81, 0).applyQuaternion(inverse)
    this.samples += 500
    while (this.samples >= 120) {
      this.work = this.pico.sample(-up.z, up.x, -up.y, -gyro.z, gyro.x, -gyro.y)
      this.samples -= 120
    }
    for (let axis = 0; axis < 6; axis++) {
      let force = 0
      for (let i = 0; i < 8; i++) force += this.response[axis * 8 + i] * (this.channels[i] - 1000)
      this.axes[axis] = force / 300
    }
    this.readAttitude(this.current, this.attitude)
    this.readAttitude(this.desired, this.target)
    this.ticks++
  }

  private readAttitude(q: Float32Array, angles: Euler) {
    this.orientation.set(q[1], -q[2], -q[0], q[3])
    angles.setFromQuaternion(this.orientation.normalize())
  }
}
