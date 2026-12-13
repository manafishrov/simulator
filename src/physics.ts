import { Fairlead } from './fairlead.ts'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { Controller } from './controller.ts'
import { surfaceAt } from './waves.ts'
import { collideHeadland, nearbyRocks, WreckContacts } from './contacts.ts'
import { cover, floorAt, heightAt, shelter } from './terrain.ts'

const { clamp, RAD2DEG } = MathUtils

// The top rail in the app model is 48 mm above the origin. The cable
// leaves its strain relief another 20 mm above the centre of that rail.
export const connector = new Vector3(0, 0.068, 0)
const hullRadii = new Vector3(0.19, 0.056, 0.185)
const up = new Vector3(0, 1, 0)
export const maxLine = 190
const segments = 96
const effectiveMass = 5.8

// World axes are east, up, south. A sheared cross-current carries two travelling
// eddies. Each comes from a stream function so its horizontal flow is solenoidal.
export function flowAt(x: number, y: number, z: number, time: number, speed: number, out: Vector3) {
  const shear = Math.max(0.23, 1 + 0.045 * y)
  const a = x * 0.36 + time * 0.11
  const b = z * 0.36 - time * 0.07
  const c = x * 0.85 + z * 0.425 + time * 0.34
  return out
    .set(
      -shear * (1 + 0.34 * Math.sin(a) * Math.cos(b)) + 0.06 * Math.sin(c),
      0.07 * Math.sin(a + b) * Math.sin(y * 0.37),
      shear * (0.32 + 0.34 * Math.cos(a) * Math.sin(b)) - 0.12 * Math.sin(c),
    )
    .multiplyScalar(speed * (1 - 0.82 * shelter(x, y, z)))
}

const normal = new Vector3()

// Project out of the contact and remove just the inward velocity, allowing slide.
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
    // Correct along the local surface normal. Projecting radially from
    // the centre of a broad ceiling can fling the line sideways into a wall.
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
  // Even the shallowest sandbank is more than six metres down. Most
  // tether nodes stay well above it and need no bathymetry interpolation.
  if (p.y - radius > -6) return
  const bottom = floorAt(p.x, p.z) + radius
  if (p.y < bottom) {
    p.y = bottom
    if (velocity) velocity.y = Math.max(0, velocity.y)
  }
}

const vectors = () => Array.from({ length: segments + 1 }, () => new Vector3())

// A lightly buoyant line with a tension-controlled reel. Positions retain
// their previous displacement (Verlet). The rope can pull but cannot push.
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
    // A revisit can descend through a small skylight. Keep the tender
    // over the opening so the initial line cannot cut across the roof.
    const anchor = overhead
      ? this.anchor.set(start.x, 0, start.z)
      : this.anchor.set(start.x - 5, 0, start.z + 8)
    const chord = this.delta.subVectors(anchor, start)
    const length = chord.length()
    const bow = this.water.set(-1, 0.3, 0).projectOnPlane(chord).normalize()
    // Equally spaced samples along a circular arc avoid a startup tension spike.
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
    // A surface tender holds station during local manoeuvres, then trails
    // the pilot. Hold outside a cave so the line feeds through the entrance.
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
    // Match open-water payout to the span plus slack. Chasing cable drag
    // with more line creates a feedback loop on long transits. Give bends
    // around the limestone room while the tender waits at the entrance.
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
      // Analytic quadratic drag over one step using displacement v*dt. The line
      // moves through water more freely along its axis than across it.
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
    // Constraint impulse at the fairlead. Assume 65 g/m including added water.
    // The tender's slip clutch absorbs short spikes from a snag or a turn.
    this.pull.multiplyScalar((0.065 * rest) / (dt * dt)).clampLength(0, 2.5)
    if (this.guide.threaded) {
      const tension = Math.min(2.5, this.pull.length() + 0.025 * this.guide.length)
      this.pull.subVectors(this.guide.next, this.guide.end).setLength(tension)
    }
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
  private readonly thrust = new Vector3()
  private readonly torque = new Vector3()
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
    this.time = 0
    this.depthHold = this.stabilized = false
    this.position.set(x, -6, z)
    this.orientation.identity()
    this.controller.reset(-this.position.y)
    this.velocity.setScalar(0)
    this.angularVelocity.setScalar(0)
    this.thrust.setScalar(0)
    this.torque.setScalar(0)
    this.thrusters.fill(0)
    this.cable.reset(this.relative.addVectors(this.position, connector), overhead)
    flowAt(x, -6, z, this.worldTime, this.currentSpeed, this.current)
  }

  private control(dt: number, axes: readonly number[]) {
    const controller = this.controller
    const { x, y, z } = this.position
    // Wave pressure decays with depth. An exposed sensor reads zero.
    const pressure = Math.max(
      0,
      -y + surfaceAt(x, z, this.worldTime) * Math.exp(Math.min(0, y) * 1.5),
    )
    controller.tick(
      axes,
      this.stabilized,
      this.depthHold,
      pressure,
      this.inverse,
      this.angularVelocity,
    )

    // The controller issues instantaneous commands. Only the simulated
    // physical response and the RPM estimate have propeller spin-up lag.
    const [surge, sway, down, pitch, yaw, roll] = controller.axes
    const spool = 1 - Math.exp(-dt / 0.085)
    this.thrust.lerp(this.force.set(sway, -down, -surge), spool)
    this.torque.lerp(this.moment.set(pitch, -yaw, -roll), spool)
    for (let i = 0; i < this.thrusters.length; i++) {
      const command = (this.motors[i] - 1000) / 1000
      this.thrusters[i] += (command - this.thrusters[i]) * spool
    }
  }

  // Approximate the displaced volume with four columns around the lower
  // pressure housing. A crest lifts the wet side while buoyancy falls away
  // on the exposed side. Fully submerged, the usual trim model takes over.
  private surfaceForces() {
    const { position, velocity, orientation, column, moment, surfaceTorque } = this
    surfaceTorque.setScalar(0)
    if (position.y < -0.46) return
    let exposed = 0
    for (let i = 0; i < 4; i++) {
      column.set(i & 1 ? 0.079 : -0.079, -0.024, i & 2 ? 0.1 : -0.1).applyQuaternion(orientation)
      const water = surfaceAt(position.x + column.x, position.z + column.z, this.worldTime)
      const dry = clamp(0.5 + (position.y + column.y - water) / 0.076, 0, 1)
      exposed += dry * 0.25
      moment.crossVectors(column, up)
      surfaceTorque.addScaledVector(moment, -dry * effectiveMass * 9.81 * 0.25)
    }
    // Propellers ventilate as the hull emerges. Resist water entry and
    // exit without imposing a position clamp at mean sea level.
    this.force.multiplyScalar(1 - exposed)
    this.force.y -= exposed * effectiveMass * 9.81 + 32 * Math.min(1, exposed * 4) * velocity.y
    surfaceTorque.applyQuaternion(this.inverse)
  }

  /** Integrate one 1/120 s tick. Positions and velocities are in SI units. */
  step(dt: number, axes: readonly number[]) {
    this.time += dt
    this.inverse.copy(this.orientation).invert()
    this.control(dt, axes)
    this.integrate(dt, 0, 0)
  }

  // After signal loss only the water, tether and unpowered hull keep moving.
  // Freeze the final controller reading and pilot time for the dive report.
  drift(dt: number, flooded: boolean) {
    this.epoch += dt
    this.inverse.copy(this.orientation).invert()
    const coast = Math.exp(-dt / 0.13)
    this.thrust.multiplyScalar(coast)
    this.torque.multiplyScalar(coast)
    for (let i = 0; i < this.thrusters.length; i++) this.thrusters[i] *= coast
    // Cinematic ballast and nose-down trim, independent of powered flight.
    this.integrate(dt, flooded ? 6.8 : 1.15, flooded ? 1.8 : 0.44)
  }

  private integrate(dt: number, ballast: number, noseDown: number) {
    const { position, orientation, velocity, relative, angularVelocity, rotation, force, moment } =
      this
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
    relative.subVectors(velocity, this.current).applyQuaternion(this.inverse)

    // Body-frame quadratic drag and thrust in N. Effective mass includes added
    // water. A small upward trim allows recovery with neutral controls.
    force.set(
      14 * this.thrust.x - drag(relative.x, 16),
      16 * this.thrust.y - drag(relative.y, 21),
      19 * this.thrust.z - drag(relative.z, 12),
    )
    force.applyQuaternion(orientation)
    this.surfaceForces()
    force.add(this.cable.pull)
    force.y += 0.1 - ballast
    velocity.addScaledVector(force, dt / effectiveMass)
    position.addScaledVector(velocity, dt)

    // Angular acceleration in the body frame. The small offset between buoyancy
    // and mass centres gives a passive righting torque. The line pulls at the top rail.
    relative.copy(this.cable.pull).applyQuaternion(this.inverse)
    moment.crossVectors(connector, relative).add(this.surfaceTorque).multiplyScalar(7)
    relative.copy(up).applyQuaternion(this.inverse)
    moment.x += 1.7 * relative.z - noseDown * relative.y
    moment.z -= 1.7 * relative.x
    // Resist residual rotation as the motors reverse. Pair the low-speed
    // drag with enough thrust moment to preserve manual turn-in. Use the
    // same hull response in both modes, leaving the Pico gains untouched.
    moment.addScaledVector(this.torque, 29)
    angularVelocity.addScaledVector(moment, dt)
    angularVelocity.multiplyScalar(1 / (1 + dt * (10 + 1.25 * angularVelocity.length())))
    const rate = angularVelocity.length()
    if (rate > 0) {
      relative.copy(angularVelocity).divideScalar(rate)
      orientation.multiply(rotation.setFromAxisAngle(relative, rate * dt)).normalize()
    }

    collide(position, 0.16, this.wrecks, velocity, orientation)
    const { guide, nodes } = this.cable
    const end = guide.end.copy(connector).applyQuaternion(orientation).add(position)
    // The tender can feed additional sections during a penetration. A
    // straight-line clamp to the boat would pull the ROV through plating.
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
      // Include the reel-stop impulse in this tick's indicated tension.
      this.cable.pull.addScaledVector(relative, (-outward * effectiveMass) / dt)
    }
    guide.update(nodes, this.wrecks)
  }
}
