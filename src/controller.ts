import { Euler, Quaternion, Vector3 } from 'three'

import { factoryTuning, tuningValues, type Tuning } from './tuning.ts'

type Bridge = {
  memory: WebAssembly.Memory
  _initialize(): void
  reset(): void
  parameters(): number
  abi_version(): number
  parameter_count(): number
  configure(): number
  inputs(): number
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
  readonly attitude = new Euler(0, 0, 0, 'YXZ')
  readonly target = new Euler(0, 0, 0, 'YXZ')
  private readonly orientation = new Quaternion()
  private readonly up = new Vector3()
  depth = 0
  private rate = 0
  private ticks = 0
  private readonly bias = new Vector3()
  private readonly drift = new Vector3()
  work = 0

  private stepLimit = 2
  private pressureScale = 1
  constructor() {
    this.pico.reset()
    this.configure(factoryTuning())
  }

  configure(settings: Tuning) {
    const parameters = tuningValues(settings)
    if (parameters.length !== this.pico.parameter_count())
      throw Error('Controller settings layout mismatch')
    new Float32Array(this.buffer, this.pico.parameters(), parameters.length).set(parameters)
    if (!this.pico.configure()) throw Error('Invalid controller settings')

    this.stepLimit = settings.smoothingFactor > 1 / 60 ? 1 / (60 * settings.smoothingFactor) : 2
    this.pressureScale = settings.fluidType === 'freshwater' ? 1029 / 997 : 1
  }

  reset(depth: number) {
    this.bias.setScalar(0)
    this.drift.setScalar(0)
    this.depth = depth * this.pressureScale
    this.attitude.set(0, 0, 0)
    this.pico.reset()
    if (!this.pico.configure()) throw Error('Could not restore controller settings')
    this.target.set(0, 0, 0)
    this.ticks = this.work = this.rate = 0
  }

  get needsPressure() {
    return this.ticks % 25 === 0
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
    random?: () => number,
  ) {
    if (this.needsPressure) {
      depth *= this.pressureScale
      if (this.ticks > 0) {
        this.rate = pressureAlpha * this.rate + (1 - pressureAlpha) * (depth - this.depth) * 20
      }
      this.depth = depth
    }
    if ((this.ticks * 60) % 500 < 60) {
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
    if (random && this.ticks % 200 === 0) {
      this.drift.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2)
    }
    this.bias.lerp(this.drift, 0.012)
    const { x, y, z } = this.bias
    this.work = this.pico.sample(
      -up.z + 0.12 * x,
      up.x + 0.12 * y,
      -up.y + 0.08 * z,
      -gyro.z - 0.013 * y,
      gyro.x + 0.013 * x,
      -gyro.y + 0.017 * (z - this.drift.z),
    )
    this.readAttitude(this.current, this.attitude)
    this.readAttitude(this.desired, this.target)
    this.ticks++
  }

  private readAttitude(q: Float32Array, angles: Euler) {
    this.orientation.set(q[1], -q[2], -q[0], q[3])
    angles.setFromQuaternion(this.orientation.normalize())
  }
}
