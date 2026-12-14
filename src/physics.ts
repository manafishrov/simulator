import { brineAt, bottomAt, inLowerCave } from './lowerCave.ts'
import { Fairlead } from './fairlead.ts'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { mass, centre, gravity, loads, accelerate } from './dynamics.ts'
import { Controller } from './controller.ts'
import { surfaceAt } from './waves.ts'
import { collideHeadland, nearbyRocks, WreckContacts } from './contacts.ts'
import { cover, heightAt, shelter, randomSequence } from './terrain.ts'

const { clamp, RAD2DEG } = MathUtils

export const connector = new Vector3(0, 0.068, 0)
const hullRadii = new Vector3(0.19, 0.056, 0.185)
const up = new Vector3(0, 1, 0)
export const maxLine = 190
const segments = 96
const towArm = connector.clone().sub(centre)

export function flowAt(x: number, y: number, z: number, time: number, speed: number, out: Vector3) {
  const shear = Math.max(0.23, 1 + 0.045 * y)
  const a = x * 0.36 + time * 0.11
  const b = z * 0.36 - time * 0.07
  const c = x * 0.85 + z * 0.425 + time * 0.34
  out
    .set(
      -shear * (1 + 0.34 * Math.sin(a) * Math.cos(b)) + 0.06 * Math.sin(c),
      0.07 * Math.sin(a + b) * Math.sin(y * 0.37),
      shear * (0.32 + 0.34 * Math.cos(a) * Math.sin(b)) - 0.12 * Math.sin(c),
    )
    .multiplyScalar(speed * (1 - 0.82 * shelter(x, y, z)))
  if (inLowerCave(x, y, z)) {
    const mix = MathUtils.smoothstep(-y, 37, 55)
    const pulse =
      speed * mix * (0.32 + 0.14 * Math.sin(0.42 * time + 0.25 * x)) * (1 - 0.85 * brineAt(x, y, z))
    out.multiplyScalar(1 - mix)
    out.x += pulse
    out.y += pulse * 0.23 * Math.sin(x * 0.47 + time * 0.35)
    out.z += pulse * 0.4 * Math.sin(x * 0.23 + z * 0.1)
  }
  return out
}

const normal = new Vector3()

function collide(
  p: Vector3,
  radius: number,
  wrecks: WreckContacts,
  velocity?: Vector3,
  attitude?: Quaternion,
) {
  for (const rock of nearbyRocks(p)) {
    const x = (p.x - rock.x) / (rock.rx + radius)
    if (Math.abs(x) >= 1) continue
    const y = (p.y - rock.y) / (rock.ry + radius)
    const z = (p.z - rock.z) / (rock.rz + radius)
    const r2 = x * x + y * y + z * z
    if (r2 >= 1) continue
    normal.set(x / (rock.rx + radius), y / (rock.ry + radius), z / (rock.rz + radius))
    const gradient = normal.length()
    if (!gradient) continue
    normal.divideScalar(gradient)
    const curvature =
      (normal.x / (rock.rx + radius)) ** 2 +
      (normal.y / (rock.ry + radius)) ** 2 +
      (normal.z / (rock.rz + radius)) ** 2
    const gap = (1 - r2) / (gradient + Math.sqrt(gradient ** 2 + curvature * (1 - r2)))
    p.addScaledVector(normal, gap)
    if (velocity) velocity.addScaledVector(normal, -Math.min(0, normal.dot(velocity)))
  }
  collideHeadland(p, radius, velocity)
  if (attitude && velocity) wrecks.collideHull(p, attitude, hullRadii, velocity)
  else wrecks.collide(p, radius, velocity)
  if (p.y - radius > -6) return
  const bottom = bottomAt(p.x, p.y, p.z) + radius
  if (p.y < bottom) {
    p.y = bottom
    if (velocity) velocity.y = Math.max(0, velocity.y)
  }
}

const vectors = () => Array.from({ length: segments + 1 }, () => new Vector3())

class Cable {
  readonly anchor = new Vector3()
  readonly nodes = vectors()
  readonly guide = new Fairlead()
  private readonly previous = vectors()
  private readonly water = new Vector3()
  private readonly delta = new Vector3()
  private readonly tangent = new Vector3()
  readonly pull = new Vector3()
  payout = 0

  reset(start: Vector3, overhead = false) {
    const anchor = overhead
      ? this.anchor.set(start.x, 0, start.z)
      : this.anchor.set(start.x - 5, 0, start.z + 8)
    const chord = this.delta.subVectors(anchor, start)
    const length = chord.length()
    const bow = this.water.set(-1, 0.3, 0).projectOnPlane(chord).normalize()
    const halfAngle = overhead ? 0.16 : 0.73
    const radius = length / (2 * Math.sin(halfAngle))
    this.payout = 2 * radius * halfAngle
    this.pull.setScalar(0)
    for (let i = 0; i <= segments; i++) {
      const angle = halfAngle * ((2 * i) / segments - 1)
      const p = this.nodes[i]
        .copy(start)
        .addScaledVector(chord, 0.5 + (radius * Math.sin(angle)) / length)
      p.addScaledVector(bow, radius * (Math.cos(angle) - Math.cos(halfAngle)))
      this.previous[i].copy(p)
    }
    this.nodes[0].copy(start)
    this.nodes[segments].copy(anchor)
    this.guide.reset(this.nodes)
  }

  step(
    dt: number,
    time: number,
    speed: number,
    hull: Vector3,
    attitude: Quaternion,
    inverse: Quaternion,
    wrecks: WreckContacts,
  ) {
    const { nodes, delta, previous, water, tangent, anchor } = this
    const dx = hull.x - anchor.x,
      dz = hull.z - anchor.z
    const offset = Math.hypot(dx, dz)
    const underRock = hull.y < -1 && heightAt(cover, hull.x, hull.z) > 0
    if (offset > 22 && !underRock && !this.guide.threaded) {
      const follow = (Math.min(3, (offset - 22) * 0.55) * dt) / offset
      anchor.x += dx * follow
      anchor.z += dz * follow
      nodes[segments].copy(anchor)
    }
    const distance = nodes[0].distanceTo(anchor)
    const slack = underRock ? 4 + distance * 0.32 : 1.05
    const tensionRate = (this.pull.length() - 1.8) * 0.9
    const demand = distance + slack - this.payout
    const feed = Math.max(demand, Math.min(tensionRate * dt, demand + distance * 0.12 + 1))
    this.payout = clamp(this.payout + clamp(feed, -0.65 * dt, 3 * dt), 2, maxLine)
    const rest = this.payout / segments
    previous[0].copy(nodes[0])
    for (let i = 1; i < segments; i++) {
      const p = nodes[i]
      flowAt(p.x, p.y, p.z, time, speed, water).multiplyScalar(dt)
      delta.subVectors(p, previous[i]).sub(water)
      previous[i].copy(p)
      tangent.subVectors(nodes[i + 1], previous[i - 1]).normalize()
      const axial = delta.dot(tangent)
      delta.addScaledVector(tangent, -axial)
      delta.multiplyScalar(1 / (1 + 36 * delta.length()))
      delta.addScaledVector(tangent, axial / (1 + 2 * Math.abs(axial)))
      p.add(delta).add(water)
      p.y += 0.055 * dt * dt
      collide(p, 0.006, wrecks)
      if (p.y > -0.28) p.y = Math.min(p.y, surfaceAt(p.x, p.z, time) - 0.006)
    }
    this.pull.setScalar(0)
    const near = (rest + 0.2) ** 2
    for (let pass = 0; pass < 10; pass++) {
      for (let i = segments - 1; i >= 0; i--) {
        const a = nodes[i],
          b = nodes[i + 1]
        if (a.distanceToSquared(hull) < near) {
          delta.subVectors(b, a).applyQuaternion(inverse).divide(hullRadii)
          normal.subVectors(a, hull).applyQuaternion(inverse).divide(hullRadii)
          const t = clamp(-normal.dot(delta) / (delta.lengthSq() || 1), 0, 1)
          normal.addScaledVector(delta, t)
          const gap = normal.length()
          if (gap < 1) {
            normal
              .setLength(1 - gap)
              .multiply(hullRadii)
              .applyQuaternion(attitude)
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
    this.pull.multiplyScalar((0.009 * rest) / (dt * dt)).clampLength(0, 2.5)
    if (this.guide.threaded) {
      const tension = Math.min(2.5, this.pull.length() + 0.025 * this.guide.length)
      this.pull.subVectors(this.guide.next, this.guide.end).setLength(tension)
    }
  }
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
  readonly controller = new Controller()
  get motors() {
    return this.controller.motors
  }
  get workPercent() {
    return this.controller.work
  }

  readonly wrecks = new WreckContacts()
  private readonly cable = new Cable()
  private readonly attitude = this.controller.attitude
  private readonly target = this.controller.target
  private readonly angularVelocity = new Vector3()
  private untilSample = 0
  private noise = randomSequence(0)
  private readonly inverse = new Quaternion()
  private readonly rotation = new Quaternion()
  private readonly force = new Vector3()
  private readonly moment = new Vector3()
  private readonly relative = new Vector3()
  private readonly surfaceTorque = new Vector3()
  private readonly column = new Vector3()
  depthHold = false
  stabilized = false

  get tether() {
    return this.cable.guide.path
  }
  get tetherBends() {
    return this.cable.guide.path.length - this.cable.nodes.length
  }
  get routedLine() {
    return this.cable.guide.length
  }
  get tension() {
    return this.cable.pull.length()
  }
  get payout() {
    return this.cable.payout + this.cable.guide.length
  }
  get heading() {
    return heading(this.attitude.y)
  }
  get pitch() {
    return this.attitude.x * RAD2DEG
  }
  get roll() {
    return -this.attitude.z * RAD2DEG
  }
  get desiredHeading() {
    return heading(this.target.y)
  }
  get desiredPitch() {
    return this.stabilized ? this.target.x * RAD2DEG : 0
  }
  get desiredRoll() {
    return this.stabilized ? -this.target.z * RAD2DEG : 0
  }
  get depth() {
    return this.controller.depth
  }
  get desiredDepth() {
    return this.controller.targetDepth
  }
  set desiredDepth(value: number) {
    this.controller.targetDepth = value
  }

  constructor() {
    this.reset()
  }

  private epoch = 0
  get worldTime() {
    return this.epoch + this.time
  }

  reset(epoch = 0, x = 0, z = 0, overhead = false) {
    this.epoch = epoch
    this.noise = randomSequence(Math.round(1000 * epoch + 31 * x - 53 * z))
    this.time = 0
    this.depthHold = this.stabilized = false
    this.position.set(x, -6, z)
    this.orientation.identity()
    this.controller.reset(-this.position.y)
    this.velocity.setScalar(0)
    this.angularVelocity.setScalar(0)
    this.untilSample = 0
    this.thrusters.fill(0)
    this.cable.reset(this.relative.addVectors(this.position, connector), overhead)
    flowAt(x, -6, z, this.worldTime, this.currentSpeed, this.current)
  }

  private control(axes: readonly number[]) {
    const controller = this.controller
    const { x, y, z } = this.position
    const pressure = controller.needsPressure
      ? Math.max(0, -y + surfaceAt(x, z, this.worldTime) * Math.exp(Math.min(0, y) * 1.5))
      : 0
    controller.tick(
      axes,
      this.stabilized,
      this.depthHold,
      pressure,
      this.inverse,
      this.angularVelocity,
      this.noise,
    )
  }

  private surfaceForces() {
    const { position, velocity, orientation, column, relative, surfaceTorque } = this
    surfaceTorque.setScalar(0)
    if (position.y < -0.46) return
    let exposed = 0
    for (let i = 0; i < 4; i++) {
      column.set(i & 1 ? 0.079 : -0.079, -0.024, i & 2 ? 0.1 : -0.1).applyQuaternion(orientation)
      const water = surfaceAt(position.x + column.x, position.z + column.z, this.worldTime)
      const dry = clamp(0.5 + (position.y + column.y - water) / 0.076, 0, 1)
      exposed += dry * 0.25
      relative.crossVectors(column, up)
      surfaceTorque.addScaledVector(relative, -dry * mass * gravity * 0.25)
    }
    this.force.multiplyScalar(1 - exposed)
    this.force.y -= exposed * mass * gravity + 32 * Math.min(1, exposed * 4) * velocity.y
    surfaceTorque.applyQuaternion(this.inverse)
  }

  step(dt: number, axes: readonly number[]) {
    this.advance(dt, axes, false)
  }

  drift(dt: number, flooded: boolean) {
    this.advance(dt, undefined, flooded)
  }

  private advance(dt: number, axes: readonly number[] | undefined, flooded: boolean) {
    const { position, orientation } = this
    this.inverse.copy(orientation).invert()
    this.cable.step(
      dt,
      this.worldTime,
      this.currentSpeed,
      position,
      orientation,
      this.inverse,
      this.wrecks,
    )
    flowAt(position.x, position.y, position.z, this.worldTime, this.currentSpeed, this.current)
    let remaining = dt
    while (remaining > 1e-10) {
      this.inverse.copy(orientation).invert()
      if (this.untilSample < 1e-10) {
        if (axes) this.control(axes)
        this.untilSample = 0.002
      }
      const h = Math.min(this.untilSample, remaining)
      if (axes) this.time += h
      else this.epoch += h
      this.integrate(h, axes ? this.motors : undefined, flooded)
      remaining -= h
      this.untilSample -= h
    }
    this.contacts(dt)
  }

  private integrate(dt: number, motors: Uint16Array | undefined, flooded: boolean) {
    const { position, orientation, velocity, relative, angularVelocity, rotation, force, moment } =
      this
    const spool = 1 - Math.exp(-dt / (motors ? 0.024 : 0.13))
    for (let i = 0; i < this.thrusters.length; i++) {
      const command = motors ? (motors[i] - 1000) / 1000 : 0
      this.thrusters[i] += (command - this.thrusters[i]) * spool
    }
    relative.subVectors(velocity, this.current).applyQuaternion(this.inverse)
    loads(this.thrusters, relative, angularVelocity, force, moment)
    relative.copy(this.cable.pull).applyQuaternion(this.inverse)
    moment.add(this.column.crossVectors(towArm, relative))
    relative.copy(up).applyQuaternion(this.inverse)
    const restoring = mass * gravity * 0.0017
    moment.x += restoring * relative.z
    moment.z -= restoring * relative.x
    const t = this.worldTime
    const amplitude = 0.002 + 0.003 * this.currentSpeed
    moment.x += amplitude * (Math.sin(t * 2.9 + position.x) + 0.48 * Math.cos(4.7 * t + position.z))
    moment.z += amplitude * (Math.cos(t * 3.8 + position.z) + 0.37 * Math.sin(5.9 * t + position.x))
    moment.y += amplitude * 0.48 * Math.sin(2.2 * t + position.x + position.z)
    if (!motors) moment.x -= (flooded ? 0.18 : 0.044) * relative.y
    force.applyQuaternion(orientation)
    this.surfaceForces()
    moment.add(this.surfaceTorque)
    force.add(this.cable.pull)
    force.y +=
      0.025 -
      (motors ? 0 : flooded ? 6.8 : 1.15) +
      2.4 * brineAt(position.x, position.y, position.z)
    force.applyQuaternion(this.inverse)
    accelerate(force, moment)
    velocity.addScaledVector(force.applyQuaternion(orientation), dt)
    position.addScaledVector(velocity, dt)
    angularVelocity.addScaledVector(moment, dt)
    const rate = angularVelocity.length()
    if (rate > 0) {
      relative.copy(angularVelocity).divideScalar(rate)
      orientation.multiply(rotation.setFromAxisAngle(relative, rate * dt)).normalize()
    }
  }

  private contacts(dt: number) {
    const { position, orientation, velocity, relative } = this
    collide(position, 0.16, this.wrecks, velocity, orientation)
    const { guide, nodes } = this.cable
    const end = guide.end.copy(connector).applyQuaternion(orientation).add(position)
    if (guide.threaded) {
      guide.update(nodes, this.wrecks)
      return
    }
    const distance = relative.subVectors(end, this.cable.anchor).length()
    if (distance > maxLine) {
      relative.divideScalar(distance)
      position.addScaledVector(relative, maxLine - distance)
      end.addScaledVector(relative, maxLine - distance)
      const outward = Math.max(0, velocity.dot(relative))
      velocity.addScaledVector(relative, -outward)
      this.cable.pull.addScaledVector(relative, (-outward * mass) / dt)
    }
    guide.update(nodes, this.wrecks)
  }
}
