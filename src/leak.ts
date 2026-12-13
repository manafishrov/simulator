import * as T from 'three'
import type { Simulation } from './physics'
import { randomSequence } from './terrain'

// Air escapes from the failed port in a short rush, then in smaller
// pockets. Once released each bubble rises independently of the hull.
export function createLeak(scene: T.Scene) {
  const random = randomSequence(348)
  const count = 165
  const bubbles = Array.from({ length: count }, (_, i) => ({
    release: 0.32 + 3.6 * (i / count) ** 2,
    phase: random() * Math.PI * 2,
    radius: 0.0012 + 0.005 * random() ** 2,
    speed: 0.14 + 0.18 * random(),
    origin: new T.Vector3(),
  }))
  const positions = new T.Float32BufferAttribute(new Float32Array(count * 3), 3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute(
    'radius',
    new T.Float32BufferAttribute(
      bubbles.map((b) => b.radius),
      1,
    ),
  )
  const spray = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute float radius;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(1350.*radius/max(.01,-p.z),1.,28.);
      }`,
      fragmentShader: `
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p);
        float fleck=exp(-96.*dot(p+vec2(.18,.16),p+vec2(.18,.16)));
        gl_FragColor=vec4(.44+fleck,.82,1.,(.06+.53*smoothstep(.26,.45,r)+fleck)*(1.-smoothstep(.4,.5,r)));
      }`,
    }),
  )
  spray.frustumCulled = false
  spray.visible = false
  scene.add(spray)
  let emitted = 0
  return (sim: Simulation, time: number) => {
    spray.visible = time > 0
    if (!spray.visible) {
      emitted = 0
      return
    }
    while (emitted < count && bubbles[emitted].release <= time) {
      bubbles[emitted++].origin
        .set(0.02, 0.02, -0.146)
        .applyQuaternion(sim.orientation)
        .add(sim.position)
    }
    for (let i = 0; i < emitted; i++) {
      const { origin, phase, release, speed } = bubbles[i]
      const t = time - release,
        r = 0.02 * (1 - Math.exp(-12 * t)) + 0.016 * t
      positions.setXYZ(
        i,
        origin.x + Math.cos(phase + 2 * t) * r + sim.current.x * t,
        origin.y + t * speed,
        origin.z + Math.sin(phase + 3 * t) * r + sim.current.z * t,
      )
    }
    positions.needsUpdate = true
    geometry.setDrawRange(0, emitted)
  }
}
