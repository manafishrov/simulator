import * as T from 'three'
import type { Simulation } from './physics.ts'
import { floorAt, randomSequence } from './terrain.ts'
import { collideHeadland, nearbyRocks } from './contacts.ts'
import { obscured } from './visibility.ts'
import { Yard } from './yard.ts'

type Animal = { id: string; x: number; y: number; z: number; phase: number; mesh: T.Mesh }
type Pilot = Pick<Simulation, 'position' | 'velocity' | 'orientation' | 'thrusters' | 'wrecks'>
const { smoothstep, clamp } = T.MathUtils
const forward = new T.Vector3(1, 0, 0)

// One shaded crack per den. Use the same rock material, sight tests and
// contact triangles as the rest of the reef. Leave room for the animal to
// back under the ledge without its arms passing through the sides.
function den(a: Animal) {
  const m = new Yard(),
    random = randomSequence(846)
  for (const [x, y, z, w, h, d] of [
    [-1.86, 0.17, 0, 0.56, 0.62, 0.91],
    [-1.15, 0.04, -0.71, 0.73, 0.56, 0.32],
    [-1.17, 0.03, 0.76, 0.82, 0.51, 0.34],
    [-1.24, 0.73, 0, 0.82, 0.228, 0.92],
    [-0.67, 0.04, -0.97, 0.41, 0.38, 0.45],
    [-1.06, -0.1, 1.2, 0.67, 0.41, 0.52],
  ]) {
    const lump = new T.IcosahedronGeometry(1, 1)
    lump
      .rotateY(random() * 3)
      .scale(w, h, d)
      .rotateX(0.09)
      .rotateZ(0.074)
    m.part(lump, 0x8c705a, [x + a.x, y + a.y, z + a.z], true)
  }
  for (let i = 0; i < 27; i++) {
    const x = a.x + random() * 0.48 - 0.39,
      z = a.z + (random() - 0.5) * 1.7
    m.part(
      new T.SphereGeometry(0.036 + random() * 0.035, 6, 4).scale(1, 0.46, 0.71),
      i % 3 === 1 ? 0xdbbe88 : 0x8f745f,
      [x, floorAt(x, z) + 0.017, z],
    )
  }
  return m.meshGeometry()
}

// A burst of blue light trails the propellers in plankton-rich water.
// Individual points stay in world space while each flash dies away.
function plankton(scene: T.Object3D) {
  const count = 480
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const birth = new T.BufferAttribute(new Float32Array(count).fill(-100), 1).setUsage(
    T.DynamicDrawUsage,
  )
  const shape = new T.BufferGeometry()
    .setAttribute('position', positions)
    .setAttribute('birth', birth)
  const clock = { value: 0 }
  const wake = new T.Points(
    shape,
    new T.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float clock;
      attribute float birth;
      varying float glow;
      void main(){
        float age=clock-birth;
        float seed=fract(float(gl_VertexID)*.61803);
        vec3 point=position+vec3(-.066,.013,.022)*age;
        vec4 p=modelViewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((4.+seed*8.)/max(.1,-p.z),1.,18.);
        glow=(1.-smoothstep(.18,.87+.58*seed,age))*smoothstep(.0,.09,age)
          *smoothstep(.09,.34,-p.z)*(1.-smoothstep(2.4,6.,-p.z));
      }`,
      fragmentShader: `
      varying float glow;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(vec3(.06,.61,1.)+vec3(.61,.38,0.)*exp(-78.*r),
          glow*(.23*exp(-13.*r)+.87*exp(-68.*r)));
      }`,
    }),
  )
  wake.frustumCulled = false
  wake.visible = false
  scene.add(wake)
  const p = new T.Vector3()
  let cursor = 0,
    until = -1,
    carry = 0
  return (t: number, dt: number, sim?: Pilot) => {
    if (!sim) {
      if (until >= 0) birth.array.fill(-100)
      until = -1
      carry = 0
      wake.visible = false
      return
    }
    const { x, y, z } = sim.position
    const patch = 0.53 * Math.sin(0.042 * x - 0.081 * z) + 0.47 * Math.cos(0.084 * x + 0.046 * z)
    let power = 0
    for (const value of sim.thrusters) power += value * value
    carry +=
      dt *
      300 *
      smoothstep(power, 0.018, 0.44) *
      smoothstep(-y, 3, 12) *
      smoothstep(patch, 0.21, 0.72)
    if (carry >= 1) {
      const wash = sim.velocity.dot(p.set(0, 0, -1).applyQuaternion(sim.orientation))
      while (carry >= 1) {
        carry--
        p.set(
          (Math.random() - 0.5) * 0.85,
          (Math.random() - 0.5) * 0.43,
          clamp(wash * 0.14, -0.18, 0.18) + (Math.random() - 0.5) * 1.56,
        )
          .applyQuaternion(sim.orientation)
          .add(sim.position)
        positions.setXYZ(cursor, p.x, p.y, p.z)
        birth.setX(cursor, t)
        cursor = (cursor + 1) % count
      }
      positions.needsUpdate = birth.needsUpdate = true
      until = t + 1.5
    }
    wake.visible = t < until
    clock.value = t
  }
}

export function createEncounters(
  scene: T.Object3D,
  animals: Animal[],
  scenery: T.Mesh[],
  mineral?: T.Material,
) {
  const dens = animals
    .filter((a) => a.id === 'octopus')
    .map((a) => {
      let rock
      if (mineral) {
        const geometry = den(a)
        geometry.computeBoundingSphere()
        rock = new T.Mesh(geometry, mineral)
        scene.add(rock)
        scenery.push(rock)
      }
      return { a, rock, retreat: 0, until: -1 }
    })
  const whales = animals.filter((a) => a.id === 'humpback')
  const swimmers = animals
    .filter((a) => ['dolphin', 'sixgill', 'seal'].includes(a.id))
    .map((a) => ({
      a,
      p: new T.Vector3(),
      velocity: new T.Vector3(),
      facing: new T.Quaternion(),
      returning: false,
      active: false,
      since: 0,
      cooldown: 0,
      angle: 0,
      side: Math.sin(a.phase * 12) > 0 ? 1 : -1,
    }))
  const wake = plankton(scene)
  const delta = new T.Vector3(),
    target = new T.Vector3(),
    axis = new T.Vector3()
  let previous = -Infinity,
    shadow = 0,
    whale = 0,
    proximity = 0
  let registered = false

  function update(t: number, eye: T.Vector3, sim?: Pilot) {
    const reset = !sim || !Number.isFinite(previous) || t < previous
    const dt = reset ? 0 : Math.min(0.25, t - previous)
    previous = sim ? t : -Infinity
    shadow = whale = proximity = 0
    wake(t, dt, reset ? undefined : sim)
    if (!sim) return
    for (const { mesh } of whales) {
      const { position, quaternion } = mesh
      if (!mesh.visible) continue
      whale = Math.max(whale, 1 - smoothstep(position.distanceTo(eye), 6, 29))
      // The long shadow travels with the whale. Penumbra broadens with depth.
      const gap = position.y - eye.y
      if (gap <= 0.5 || gap > 28) continue
      axis.copy(forward).applyQuaternion(quaternion)
      delta.subVectors(eye, position)
      const reach = delta.dot(axis)
      const across = delta.x * axis.z - delta.z * axis.x
      const r = (reach / 6) ** 2 + (across / (1.25 + gap * 0.08)) ** 2
      shadow = Math.max(shadow, (1 - smoothstep(r, 0.1, 2.2)) * (1 - smoothstep(gap, 9, 28)))
    }
    for (const den of dens) {
      const { a, rock } = den
      if (!registered && rock) sim.wrecks.add(rock.geometry)
      if (reset) {
        den.until = -1
        den.retreat = 0
      }
      const gap = a.mesh.position.distanceTo(eye)
      if (gap > 30) continue
      if (
        (gap < 2.25 || (gap < 5 && sim.velocity.length() > 0.55)) &&
        !obscured(eye, a.mesh.position, scenery)
      )
        den.until = t + 6
      const hide = t < den.until
      den.retreat += ((hide ? 1 : 0) - den.retreat) * (1 - Math.exp(-dt * (hide ? 2.05 : 0.49)))
      const x = a.x + 0.14 * Math.cos(0.34 * t) - 1.06 * den.retreat,
        z = a.z + 0.095 * Math.sin(0.61 * t) * (1 - den.retreat)
      a.mesh.position.set(
        x,
        T.MathUtils.lerp(floorAt(x, z), a.y, den.retreat) + 0.021 + 0.21 * a.mesh.scale.x,
        z,
      )
      a.mesh.rotation.set(0, 0.24 * Math.sin(0.56 * t) * (1 - den.retreat), 0.024 * Math.cos(t))
    }
    registered = true
    for (const swimmer of swimmers) {
      const { a, p, velocity } = swimmer,
        { mesh } = a
      if (reset) {
        swimmer.active = false
        swimmer.cooldown = 0
      }
      const shark = a.id === 'sixgill'
      const seal = a.id === 'seal'
      if (shark) {
        const distance = (swimmer.active ? p : mesh.position).distanceTo(eye)
        proximity = Math.max(proximity, 1 - smoothstep(distance, 3, 14))
      }
      if (!swimmer.active) {
        if (
          t < swimmer.cooldown ||
          !mesh.visible ||
          mesh.position.distanceToSquared(eye) > (shark ? 100 : 144) ||
          obscured(eye, mesh.position, scenery)
        )
          continue
        swimmer.active = true
        swimmer.since = t
        swimmer.returning = false
        p.copy(mesh.position)
        swimmer.facing.copy(mesh.quaternion)
        velocity
          .copy(forward)
          .applyQuaternion(mesh.quaternion)
          .multiplyScalar(shark ? 0.8 : 1.7)
        swimmer.angle = Math.atan2(p.z - eye.z, p.x - eye.x)
      }
      // Follow the pilot's course, peel away gently and rejoin the
      // unperturbed patrol. No teleport when the pilot turns or stops.
      const age = t - swimmer.since
      const range = p.distanceTo(eye)
      if (age > (shark ? 32 : 24) || range > 17 || Math.abs(eye.y - a.y) > 8)
        swimmer.returning = true
      if (swimmer.returning) {
        target.copy(mesh.position)
        if (target.distanceToSquared(p) < 0.09 || (range > 31 && !mesh.visible)) {
          swimmer.active = false
          swimmer.cooldown = t + 26
          continue
        }
      } else if (shark) {
        swimmer.angle += swimmer.side * dt * 0.255
        const radius = 4.7 + 0.88 * Math.cos(0.45 * age)
        target
          .set(
            radius * Math.cos(swimmer.angle),
            0.84 * Math.sin(0.39 * age),
            radius * Math.sin(swimmer.angle),
          )
          .add(eye)
      } else {
        axis.set(0, 0, -1).applyQuaternion(sim.orientation).setY(0).normalize()
        const span = swimmer.side * (2.27 + 1.16 * Math.cos(age * 0.38))
        target.copy(eye).addScaledVector(axis, (seal ? 2.1 : 3.8) + 1.33 * Math.sin(0.55 * age))
        target.x += axis.z * span
        target.z -= axis.x * span
        target.y += 0.92 * Math.sin(0.85 * age) + 0.68
      }
      target.y = clamp(
        target.y,
        Math.max(a.y - 4, floorAt(target.x, target.z) + 1.1),
        Math.min(-1.4, a.y + 5),
      )
      const cruise = shark ? 1.5 : seal ? 2.1 : 3.8
      delta.subVectors(target, p).clampLength(0, swimmer.returning ? cruise * 1.6 : cruise)
      velocity.lerp(delta, 1 - Math.exp(-dt * 1.62))
      target.copy(p).addScaledVector(velocity, dt)
      axis.copy(target)
      sim.wrecks.collide(axis, 0.24)
      collideHeadland(axis, 0.24)
      const rock = nearbyRocks(target).some(
        (r) =>
          ((target.x - r.x) / (r.rx + 0.35)) ** 2 +
            ((target.y - r.y) / (r.ry + 0.35)) ** 2 +
            ((target.z - r.z) / (r.rz + 0.35)) ** 2 <
          1,
      )
      if (rock || !axis.equals(target) || target.y < floorAt(target.x, target.z) + 0.56) {
        swimmer.returning = true
        velocity.multiplyScalar(0.32)
      } else p.copy(target)
      if (velocity.lengthSq() > 0.012) {
        const yaw = Math.atan2(-velocity.z, velocity.x)
        const pitch = Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z))
        mesh.rotation.set(0.12 * Math.cos(age * 0.48), yaw, pitch, 'YZX')
        swimmer.facing.rotateTowards(mesh.quaternion, dt * (shark ? 1.1 : 2.4))
      }
      mesh.quaternion.copy(swimmer.facing)
      mesh.position.copy(p)
      mesh.visible = range < 30
    }
  }
  return {
    update,
    get proximity() {
      return proximity
    },
    get shadow() {
      return shadow
    },
    get whale() {
      return whale
    },
  }
}
