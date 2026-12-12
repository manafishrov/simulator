import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { floorAt, rocks } from './terrain.ts'

const { clamp, DEG2RAD, RAD2DEG } = MathUtils
const anchor = new Vector3(-5, 0, 8)
// The top rail in the app model is 48 mm above the origin. The cable
// leaves its strain relief another 20 mm above the centre of that rail.
export const connector = new Vector3(0, 0.068, 0)
const hullRadii = new Vector3(0.19, 0.056, 0.185)
const up = new Vector3(0, 1, 0)
const maxLine = 32
const segments = 40
const effectiveMass = 5.8

// World axes are east, up, south. A sheared cross-current carries two travelling
// eddies. Each comes from a stream function so its horizontal flow is solenoidal.
export function flowAt(x: number, y: number, z: number, time: number, speed: number, out: Vector3) {
  const shear = 1 + 0.045 * y
  const a = x * 0.36 + time * 0.11
  const b = z * 0.36 - time * 0.07
  const c = x * 0.85 + z * 0.425 + time * 0.34
  return out.set(
    -shear * (1 + 0.34 * Math.sin(a) * Math.cos(b)) + 0.06 * Math.sin(c),
    0.07 * Math.sin(a + b) * Math.sin(y * 0.37),
    shear * (0.32 + 0.34 * Math.cos(a) * Math.sin(b)) - 0.12 * Math.sin(c),
  ).multiplyScalar(speed)
}

const normal = new Vector3()

// Project out of the contact and remove just the inward velocity, allowing slide.
function collide(p: Vector3, radius: number, velocity?: Vector3) {
  for (const rock of rocks) {
    const x = (p.x - rock.x) / (rock.rx + radius)
    if (Math.abs(x) >= 1) continue
    const y = (p.y - rock.y) / (rock.ry + radius)
    const z = (p.z - rock.z) / (rock.rz + radius)
    const r2 = x * x + y * y + z * z
    if (r2 >= 1) continue
    const scale = 1 / Math.sqrt(r2 || 1)
    p.set(rock.x + x * scale * (rock.rx + radius), rock.y + y * scale * (rock.ry + radius),
      rock.z + z * scale * (rock.rz + radius))
    if (velocity) {
      normal.set(x / (rock.rx + radius), y / (rock.ry + radius), z / (rock.rz + radius)).normalize()
      velocity.addScaledVector(normal, -Math.min(0, normal.dot(velocity)))
    }
  }
  const bottom = floorAt(p.x, p.z) + radius
  if (p.y < bottom) {
    p.y = bottom
    if (velocity) velocity.y = Math.max(0, velocity.y)
  }
  if (p.y > -radius) {
    p.y = -radius
    if (velocity) velocity.y = Math.min(0, velocity.y)
  }
}

const vectors = () => Array.from({ length: segments + 1 }, () => new Vector3())

// A lightly buoyant line with a slow automatic take-up reel. Positions retain
// their previous displacement (Verlet). The rope can pull but cannot push.
class Cable {
  readonly nodes = vectors()
  private readonly previous = vectors()
  private readonly water = new Vector3()
  private readonly delta = new Vector3()
  private readonly tangent = new Vector3()
  readonly pull = new Vector3()
  payout = 0

  reset(start: Vector3) {
    const chord = this.delta.subVectors(anchor, start)
    const length = chord.length()
    const bow = this.water.set(-1, 0.3, 0).projectOnPlane(chord).normalize()
    // Equally spaced samples along a circular arc avoid a startup tension spike.
    const halfAngle = 0.73
    const radius = length / (2 * Math.sin(halfAngle))
    this.payout = 2 * radius * halfAngle
    this.pull.setScalar(0)
    for (let i = 0; i <= segments; i++) {
      const angle = halfAngle * (2 * i / segments - 1)
      const p = this.nodes[i].copy(start).addScaledVector(chord, 0.5 + radius * Math.sin(angle) / length)
      p.addScaledVector(bow, radius * (Math.cos(angle) - Math.cos(halfAngle)))
      this.previous[i].copy(p)
    }
    this.nodes[0].copy(start)
    this.nodes[segments].copy(anchor)
  }

  step(dt: number, time: number, speed: number, hull: Vector3, attitude: Quaternion, inverse: Quaternion) {
    const { nodes, delta, previous, water, tangent } = this
    const distance = nodes[0].distanceTo(anchor)
    const target = clamp(distance + 1.05, 2, maxLine)
    this.payout += clamp(target - this.payout, -0.65 * dt, 2 * dt)
    const rest = this.payout / segments
    previous[0].copy(nodes[0])
    for (let i = 1; i < segments; i++) {
      const p = nodes[i]
      flowAt(p.x, p.y, p.z, time, speed, water).multiplyScalar(dt)
      delta.subVectors(p, previous[i]).sub(water)
      previous[i].copy(p)
      // Analytic quadratic drag over one step using displacement v*dt. The line
      // moves through water more freely along its axis than across it.
      tangent.subVectors(nodes[i + 1], previous[i - 1]).normalize()
      const axial = delta.dot(tangent)
      delta.addScaledVector(tangent, -axial)
      delta.multiplyScalar(1 / (1 + 36 * delta.length()))
      delta.addScaledVector(tangent, axial / (1 + 2 * Math.abs(axial)))
      p.add(delta).add(water)
      p.y += 0.055 * dt * dt
      collide(p, 0.006)
    }
    this.pull.setScalar(0)
    const near = (rest + 0.2) ** 2
    for (let pass = 0; pass < 10; pass++) {
      for (let i = segments - 1; i >= 0; i--) {
        const a = nodes[i], b = nodes[i + 1]
        // On reversal an entire span can cut through the vehicle even with
        // both ends outside it. Push the closest point clear of the hull.
        if (a.distanceToSquared(hull) < near) {
          // A sphere large enough to clear the thrusters would also bury
          // the centre mount. Test the span in the hull's ellipsoid instead.
          delta.subVectors(b, a).applyQuaternion(inverse).divide(hullRadii)
          normal.subVectors(a, hull).applyQuaternion(inverse).divide(hullRadii)
          const t = clamp(-normal.dot(delta) / (delta.lengthSq() || 1), 0, 1)
          normal.addScaledVector(delta, t)
          const gap = normal.length()
          if (gap < 1) {
            normal.setLength(1 - gap).multiply(hullRadii).applyQuaternion(attitude)
            if (i > 0) a.addScaledVector(normal, 1 - t)
            if (i < segments - 1) b.addScaledVector(normal, i === 0 ? 1 : t)
          }
        }
        const length = delta.subVectors(b, a).length()
        if (length <= rest) continue
        const fixed = i === 0 || i === segments - 1
        delta.multiplyScalar((1 - rest / length) * (fixed ? 1 : 0.5))
        if (i > 0) a.add(delta)
        else this.pull.add(delta)
        if (i < segments - 1) b.sub(delta)
      }
    }
    // Constraint impulse at the fairlead. Assume 65 g/m including added water.
    this.pull.multiplyScalar(0.065 * rest / (dt * dt))
  }
}

function drag(v: number, coefficient: number) {
  return v * (1.5 + coefficient * Math.abs(v))
}

function heading(yaw: number) {
  return MathUtils.euclideanModulo(-yaw * RAD2DEG, 360)
}

export class Simulation {
  readonly position = new Vector3()
  readonly velocity = new Vector3()
  readonly current = new Vector3()
  readonly orientation = new Quaternion()
  readonly thrusters = Array<number>(8).fill(0)
  currentSpeed = 0.28
  time = 0
  workPercent = 0

  private readonly cable = new Cable()
  private readonly attitude = new Euler(0, 0, 0, 'YXZ')
  private readonly target = new Euler(0, 0, 0, 'YXZ')
  private readonly angularVelocity = new Vector3()
  private readonly thrust = new Vector3()
  private readonly torque = new Vector3()
  private readonly inverse = new Quaternion()
  private readonly rotation = new Quaternion()
  private readonly force = new Vector3()
  private readonly moment = new Vector3()
  private readonly relative = new Vector3()
  private holding = false
  private leveling = false
  private depthTarget?: number

  get tether() { return this.cable.nodes }
  get tension() { return this.cable.pull.length() }
  get payout() { return this.cable.payout }
  get heading() { return heading(this.attitude.y) }
  get pitch() { return this.attitude.x * RAD2DEG }
  get roll() { return -this.attitude.z * RAD2DEG }
  get desiredHeading() { return heading(this.target.y) }
  get desiredPitch() { return this.target.x * RAD2DEG }
  get desiredRoll() { return MathUtils.euclideanModulo(-this.target.z * RAD2DEG + 180, 360) - 180 }
  get desiredDepth() { return this.depthTarget ?? -this.position.y }
  set desiredDepth(value: number) { this.depthTarget = Math.max(0, value) }
  get depthHold() { return this.holding }
  set depthHold(value: boolean) {
    this.depthTarget = value ? this.desiredDepth : undefined
    this.holding = value
  }
  get stabilized() { return this.leveling }
  set stabilized(value: boolean) {
    if (value && !this.leveling) this.target.set(0, this.attitude.y, 0)
    this.leveling = value
  }

  constructor() { this.reset() }

  reset() {
    this.time = this.workPercent = 0
    this.depthHold = this.stabilized = false
    this.position.set(0, -6, 0)
    this.orientation.identity()
    this.attitude.set(0, 0, 0)
    this.target.set(0, 0, 0)
    this.velocity.setScalar(0)
    this.angularVelocity.setScalar(0)
    this.thrust.setScalar(0)
    this.torque.setScalar(0)
    this.thrusters.fill(0)
    this.cable.reset(this.relative.addVectors(this.position, connector))
    flowAt(0, -6, 0, 0, this.currentSpeed, this.current)
  }

  // Manafish input order and target rates from the stock non-FPV regulator.
  // PID gains, force limits and hydrodynamic coefficients are simulator estimates.
  private control(dt: number, axes: readonly number[]) {
    const [surge = 0, sway = 0, down = 0, pitch = 0, yaw = 0, roll = 0] = axes
    const { force, moment, target, rotation } = this
    force.set(sway, -down, -surge)
    if (this.depthHold) {
      this.desiredDepth += down * 0.5 * dt
      force.y = clamp(-3.2 * (this.desiredDepth + this.position.y) - 1.65 * this.velocity.y, -1, 1)
      // With depth hold the pilots' movement axes stay level even at high pitch.
      force.applyAxisAngle(up, this.attitude.y).applyQuaternion(this.inverse)
    }
    moment.set(pitch, -yaw, -roll)
    if (this.stabilized) {
      const angle = 120 * DEG2RAD * dt
      target.x = clamp(target.x + pitch * angle, -80 * DEG2RAD, 80 * DEG2RAD)
      target.y -= yaw * angle
      target.z -= roll * angle
      rotation.setFromEuler(target).premultiply(this.inverse)
      moment.set(rotation.x, rotation.y, rotation.z).multiplyScalar(rotation.w < 0 ? -10 : 10)
      moment.addScaledVector(this.angularVelocity, -0.88).clampScalar(-1, 1)
    }
    const spool = 1 - Math.exp(-dt / 0.085)
    this.thrust.lerp(force, spool)
    this.torque.lerp(moment, spool)
    const { x: s, y: h, z: f } = this.thrust
    const { x: p, y, z: r } = this.torque
    // Signed rotor commands in app chart order, before the default 30% power cap.
    const t = this.thrusters
    t[0] = -f + s + y
    t[1] = -f - s - y
    t[2] = -h + p - r
    t[3] = -h + p + r
    t[4] = -h - p - r
    t[5] = -h - p + r
    t[6] = -t[0]
    t[7] = -t[1]
    this.workPercent = 0
    for (let i = 0; i < t.length; i++) {
      this.workPercent += Math.min(1, Math.abs(t[i])) * 100 / t.length
      t[i] = clamp(t[i] * 0.3, -1, 1)
    }
  }

  /** Integrate one 1/120 s tick. Positions and velocities are in SI units. */
  step(dt: number, axes: readonly number[]) {
    this.time += dt
    const { position, orientation, velocity, relative, angularVelocity, rotation, force, moment } = this
    this.inverse.copy(orientation).invert()
    this.control(dt, axes)
    this.cable.step(dt, this.time, this.currentSpeed, position, orientation, this.inverse)
    flowAt(position.x, position.y, position.z, this.time, this.currentSpeed, this.current)
    relative.subVectors(velocity, this.current).applyQuaternion(this.inverse)

    // Body-frame quadratic drag and thrust in N. Effective mass includes added
    // water. A small upward trim allows recovery with neutral controls.
    force.set(14 * this.thrust.x - drag(relative.x, 16),
      16 * this.thrust.y - drag(relative.y, 21), 19 * this.thrust.z - drag(relative.z, 12))
    force.applyQuaternion(orientation).add(this.cable.pull)
    force.y += 0.1
    velocity.addScaledVector(force, dt / effectiveMass)
    position.addScaledVector(velocity, dt)

    // Angular acceleration in the body frame. The small offset between buoyancy
    // and mass centres gives a passive righting torque. The line pulls at the top rail.
    relative.copy(this.cable.pull).applyQuaternion(this.inverse)
    moment.crossVectors(connector, relative).multiplyScalar(7)
    relative.copy(up).applyQuaternion(this.inverse)
    moment.x += 1.7 * relative.z
    moment.z -= 1.7 * relative.x
    moment.addScaledVector(this.torque, 16)
    angularVelocity.addScaledVector(moment, dt)
    angularVelocity.multiplyScalar(1 / (1 + dt * (2.6 + 1.25 * angularVelocity.length())))
    const rate = angularVelocity.length()
    if (rate > 0) {
      relative.copy(angularVelocity).divideScalar(rate)
      orientation.multiply(rotation.setFromAxisAngle(relative, rate * dt)).normalize()
    }
    this.attitude.setFromQuaternion(orientation)

    collide(position, 0.16, velocity)
    const end = this.tether[0].copy(connector).applyQuaternion(orientation).add(position)
    const distance = relative.subVectors(end, anchor).length()
    if (distance > maxLine) {
      relative.divideScalar(distance)
      position.addScaledVector(relative, maxLine - distance)
      end.addScaledVector(relative, maxLine - distance)
      const outward = Math.max(0, velocity.dot(relative))
      velocity.addScaledVector(relative, -outward)
      // Include the reel-stop impulse in this tick's indicated tension.
      this.cable.pull.addScaledVector(relative, -outward * effectiveMass / dt)
    }
  }
}
