import assert from 'node:assert/strict'
import { describe, test } from 'vitest'
import { Euler, Line3, Quaternion, Vector3 } from 'three'
import { accelerate, centre, gravity, loads, mass } from '../src/dynamics.ts'
import hull from '../src/hull.json' with { type: 'json' }
import { flowAt, maxLine, Simulation } from '../src/physics.ts'
import { floorAt, rockRadius, rocks } from '../src/terrain.ts'

function near(actual: number, expected: number, tolerance = 0.005) {
  assert(
    Math.abs(actual - expected) < tolerance,
    `${actual} differs from ${expected} by at least ${tolerance}`,
  )
}

function advance(sim: Simulation, seconds: number, axes: number[] = []) {
  for (let i = 0; i < seconds * 120; i++) sim.step(1 / 120, axes)
}

function stillWater() {
  const sim = new Simulation()
  sim.currentSpeed = 0
  return sim
}

describe('vehicle dynamics', () => {
  test('the assembled ROV weighs 3–4 kg before accounting for the water it accelerates', () => {
    assert(mass >= 3 && mass <= 4)
    const force = new Vector3(1, 1, 1)
    accelerate(force, new Vector3())
    assert(force.z > force.x && force.x > force.y)
    assert(force.z < 1 / mass)
  })

  test('each full motor produces 600 grams of thrust through its own rotor in either direction', () => {
    const force = new Vector3(),
      torque = new Vector3(),
      still = new Vector3()
    assert.equal(hull.thrusters.length, 8)
    for (const [i, rotor] of hull.thrusters.entries()) {
      for (const sign of [-1, 1]) {
        const motors = Array(8).fill(0)
        motors[i] = sign
        loads(motors, still, still, force, torque)
        near(force.length(), 0.6 * gravity, 0.00001)
        assert(force.dot(new Vector3().fromArray(rotor.axis)) * sign > 5.88)
        const arm = new Vector3().fromArray(rotor.position).sub(centre)
        assert(arm.cross(force).distanceTo(torque) < 1e-6)
      }
    }
  })

  test('uneven drag pitches the nose up in surge and rolls the hull in sway until stabilized', () => {
    for (const input of [[1], [0, 1]]) {
      const sim = stillWater()
      advance(sim, 2, input)
      if (input[0]) assert(sim.pitch > 22)
      else assert(Math.abs(sim.roll) > 35)
      sim.reset()
      sim.stabilized = true
      advance(sim, 2, input)
      assert(Math.abs(sim.pitch) < 2 && Math.abs(sim.roll) < 2)
    }
  })

  test('manual turns carry angular momentum through release on all three axes', () => {
    for (const axis of [3, 4, 5]) {
      const sim = stillWater(),
        input = Array(6).fill(0)
      input[axis] = 1
      advance(sim, 0.5, input)
      const released = sim.orientation.clone()
      assert(released.angleTo(new Quaternion()) > Math.PI / 2)
      advance(sim, 0.2)
      assert(sim.orientation.angleTo(released) > Math.PI / 6)
    }
  })

  test('IMU error moves a stabilized idle hull slightly without accumulating drift', () => {
    const sim = stillWater(),
      level = new Quaternion()
    sim.stabilized = true
    let peak = 0
    for (let i = 0; i < 1200; i++) {
      sim.step(1 / 120, [])
      peak = Math.max(peak, (sim.orientation.angleTo(level) * 180) / Math.PI)
    }
    assert(peak > 0.25 && peak < 1.2)
  })

  test('each positive Manafish axis moves in the correct direction', () => {
    const responses = [
      (s: Simulation) => -s.velocity.z,
      (s: Simulation) => s.velocity.x,
      (s: Simulation) => -s.velocity.y,
      (s: Simulation) => s.pitch,
      (s: Simulation) => (s.heading > 180 ? s.heading - 360 : s.heading),
      (s: Simulation) => s.roll,
    ]
    responses.forEach((read, axis) => {
      const sim = stillWater()
      const input = Array(8).fill(0)
      input[axis] = 1
      advance(sim, 0.5, input)
      assert(read(sim) > (axis < 3 ? 0.5 : 30))
      assert.equal(sim.thrusters.filter((value) => Math.abs(value) > 0.2).length, 4)
    })
  })

  test('thrust spools up and the vehicle coasts before drag slows it', () => {
    const sim = stillWater()
    sim.step(1 / 120, [1])
    assert(sim.thrusters[0] > 0)
    assert(sim.thrusters[0] < 0.1)
    advance(sim, 1, [1])
    const speed = -sim.velocity.z
    assert(speed > 0.9)
    advance(sim, 0.5)
    assert(-sim.velocity.z > 0.1)
    assert(-sim.velocity.z < speed)
  })

  test('depth hold captures now or uses a pending target and updates at 0.5 m/s', () => {
    const sim = stillWater()
    advance(sim, 0.5, [0, 0, 1])
    const depth = -sim.position.y
    sim.depthHold = true
    advance(sim, 1, [0, 0, -1])
    near(sim.desiredDepth, depth - 0.5)
    sim.depthHold = false
    sim.desiredDepth = 5
    sim.depthHold = true
    advance(sim, 5)
    near(-sim.position.y, 5, 0.05)
    sim.depthHold = false
    advance(sim, 1 / 60)
    near(sim.desiredDepth, sim.depth)
  })

  test('stabilization levels the vehicle, preserves heading and integrates body commands', () => {
    const sim = stillWater()
    advance(sim, 0.4, [0, 0, 0, 1, -1, 1])
    const heading = sim.heading
    sim.stabilized = true
    advance(sim, 1 / 60)
    const locked = sim.desiredHeading
    near(locked, heading)
    near(sim.desiredPitch, 0)
    near(sim.desiredRoll, 0)
    advance(sim, 8)
    assert(Math.abs(sim.pitch) < 1)
    assert(Math.abs(sim.roll) < 1)
    advance(sim, 1, [0, 0, 0, 1, 1, -1])
    near(sim.desiredPitch, 80)
    near(sim.desiredRoll, -120)
    near(sim.desiredHeading, (locked + 120) % 360)
    near(sim.orientation.length(), 1, 5e-9)
  })

  test('stabilized turns settle after release without a second swing', () => {
    for (const axis of [3, 4, 5]) {
      const sim = stillWater()
      sim.stabilized = true
      const input = Array(6).fill(0)
      input[axis] = 1
      advance(sim, 0.5, input)
      const target = [sim.desiredPitch, sim.desiredHeading, sim.desiredRoll][axis - 3]
      near(target, 60)
      const measured = [sim.pitch, sim.heading, sim.roll][axis - 3]
      assert(measured > 40 && measured < target)
      const attitude = new Euler(0, 0, 0, 'YXZ')
      let peak = 0
      for (let tick = 0; tick < 240; tick++) {
        sim.step(1 / 120, [])
        attitude.setFromQuaternion(sim.orientation)
        const angle = ([attitude.x, -attitude.y, -attitude.z][axis - 3] * 180) / Math.PI
        peak = Math.max(peak, angle - target)
        if (tick >= 96) assert(Math.abs(angle - target) < 3, 'still swinging on axis ' + axis)
      }
      assert(peak < (axis === 4 ? 3 : 1.5), 'overshoot on axis ' + axis + ' was ' + peak)
    }
  })

  test('a strong cross-current cannot push the pilot camera inside a weathered reef face', () => {
    const sim = new Simulation()
    sim.currentSpeed = 1
    sim.reset()
    sim.stabilized = sim.depthHold = true
    const eye = new Vector3()
    const local = new Vector3()
    for (let i = 0; i < 10 * 120; i++) {
      sim.step(1 / 120, [1])
      eye.set(0, 0, -0.144).applyQuaternion(sim.orientation).add(sim.position)
      for (const r of rocks) {
        local.set((eye.x - r.x) / r.rx, (eye.y - r.y) / r.ry, (eye.z - r.z) / r.rz)
        const distance = local.length()
        if (distance > 1.15) continue
        const { x, y, z } = local.normalize()
        assert(distance >= rockRadius(x, y, z), `camera clipped the reef at ${sim.time} s`)
      }
    }
  })

  test('seafloor and reef contacts keep the hull clear of rock', () => {
    const sim = stillWater()
    advance(sim, 4, [0, 0, 1])
    near(sim.position.y - floorAt(sim.position.x, sim.position.z), 0.16)
    sim.reset()
    const r = rocks[0]
    sim.position.set(r.x, r.y + r.ry, r.z)
    sim.velocity.set(0, -1, 0)
    sim.step(1 / 120, [])
    near(sim.position.y, r.y + r.ry + 0.16)
    near(sim.velocity.y, 0)
  })
})

describe('water and tether', () => {
  test('flow varies with location, depth and time, and moves both vehicle and line', () => {
    const sample = (x: number, y: number, t: number) => flowAt(x, y, 0, t, 0.5, new Vector3())
    const here = sample(0, -6, 0)
    assert(!here.equals(sample(2, -6, 0)))
    assert(!here.equals(sample(0, -1, 0)))
    assert(!here.equals(sample(0, -6, 5)))
    const still = stillWater()
    const moving = new Simulation()
    advance(still, 3)
    advance(moving, 3)
    assert.equal(still.current.length(), 0)
    assert(moving.position.x < still.position.x - 0.3)
    assert(moving.tether[20].distanceTo(still.tether[20]) > 0.25)
    assert(moving.tension > still.tension)
  })

  test('the tender follows a crossing longer than the reel without pulling the ROV to a stop', () => {
    const sim = stillWater()
    sim.reset(0, -17, -220)
    const start = sim.position.clone()
    const anchor = sim.tether.at(-1)!
    const initial = sim.payout
    sim.depthHold = sim.stabilized = true
    sim.desiredDepth = 1
    advance(sim, 12)
    advance(sim, 360, [-1])
    const connector = new Vector3(0, 0.068, 0).applyQuaternion(sim.orientation).add(sim.position)
    assert(sim.tether[0].distanceTo(connector) < 1e-8)
    assert(sim.position.distanceTo(start) > 2 * maxLine)
    assert(anchor.z > 120)
    assert.equal(anchor.y, 0)
    assert(sim.payout > initial && sim.payout < 35)
    assert(connector.distanceTo(anchor) < sim.payout)
    assert(sim.tension <= 2.5 + 1e-6)
    assert(sim.velocity.z > 0.9)
  })

  test('a cross-current does not spin the idle vehicle around an aft tow point', () => {
    const sim = new Simulation()
    advance(sim, 6)
    assert(Math.min(sim.heading, 360 - sim.heading) < 3)
    assert(sim.position.x < -0.5)
  })

  test('the cable passes around the hull during a turn', () => {
    const sim = stillWater()
    sim.stabilized = true
    const span = new Line3(),
      closest = new Vector3()
    let minGap = Infinity
    const hull = new Vector3(0.19, 0.056, 0.185)
    const origin = new Vector3()
    for (let i = 0; i < 360; i++) {
      sim.step(1 / 120, [0, 0, 0, 0, 1])
      const inverse = sim.orientation.clone().invert()
      const local = (p: Vector3) =>
        p.clone().sub(sim.position).applyQuaternion(inverse).divide(hull)
      for (let j = 1; j < sim.tether.length; j++) {
        span
          .set(local(sim.tether[j - 1]), local(sim.tether[j]))
          .closestPointToPoint(origin, true, closest)
        minGap = Math.min(minGap, closest.length())
      }
    }
    assert(minGap > 0.98)
  })

  test('reset restores all dynamic state for deterministic replay', () => {
    const sim = new Simulation()
    const input = [0.6, 1, -0.3, 1, 0.1, 0.9]
    advance(sim, 2, input)
    const position = sim.position.clone(),
      orientation = sim.orientation.clone()
    const cable = sim.tether.map((p) => p.clone())
    sim.depthHold = sim.stabilized = true
    advance(sim, 1)
    sim.reset()
    advance(sim, 2, input)
    assert(sim.position.equals(position))
    assert(sim.orientation.equals(orientation))
    assert(sim.tether.every((p, i) => p.equals(cable[i])))
  })
})
