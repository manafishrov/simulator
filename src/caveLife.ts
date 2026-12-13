import * as T from 'three'
import { randomSequence } from './terrain.ts'

export function silverSchool(
  scene: T.Object3D,
  shape: { near: T.BufferGeometry; far: T.BufferGeometry },
  material: T.Material,
) {
  const rng = randomSequence(1733)
  const fish = new T.InstancedMesh(shape.far, material, 820)
  fish.position.set(38, -14, -6)
  fish.boundingSphere = new T.Sphere(new T.Vector3(), 11)
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const school = Array.from({ length: fish.count }, (_, i) => {
    const height = rng() * 2 - 1
    const side = rng() * 2 - 1
    const angle = height * 5.7 + (i % 3 === 0 ? 3.4 : 0) + (rng() - 0.5) * 2.3
    return { height, side, angle, length: 0.19 + 0.21 * rng(), phase: rng() * 6.28 }
  })
  scene.add(fish)
  const pose = new T.Object3D()
  const offset = new T.Vector3(),
    local = new T.Vector3()
  function update(t: number, eye: T.Vector3) {
    local.subVectors(eye, fish.position)
    fish.visible = local.lengthSq() < 29 ** 2
    if (!fish.visible) return
    fish.geometry = local.lengthSq() < 9 ** 2 ? shape.near : shape.far
    for (let i = 0; i < school.length; i++) {
      const f = school[i]
      const a = f.angle + t * 0.31 + 0.24 * Math.sin(f.height * 3 + t * 0.57)
      const r = 3.22 + 0.79 * f.side + 0.86 * Math.sin(4 * f.height + 0.47 * t)
      const bank = 2 * a + 0.36 * t
      pose.position.set(
        r * Math.sin(a) - f.height,
        7 * f.height + 0.52 * Math.sin(bank) + 0.38 * Math.cos(f.phase),
        0.86 * r * Math.cos(a) - 0.7 * f.height,
      )
      offset.subVectors(pose.position, local)
      const d = offset.length()
      if (d < 2.7)
        pose.position.addScaledVector(
          offset,
          (1.64 * (1 - T.MathUtils.smoothstep(d, 0.07, 2.7))) / Math.max(0.01, d),
        )
      pose.rotation.set(
        0.31 + 0.47 * Math.sin(bank) + 0.08 * Math.sin(t + f.phase),
        Math.atan2(0.86 * Math.sin(a), Math.cos(a)),
        0.35 * Math.cos(bank),
        'YZX',
      )
      pose.scale.setScalar(f.length)
      pose.updateMatrix()
      fish.setMatrixAt(i, pose.matrix)
    }
    fish.instanceMatrix.needsUpdate = true
  }
  return { fish, update }
}

export function sparkPassage(scene: T.Object3D) {
  const rng = randomSequence(1345)
  const xyz: number[] = []
  for (let i = 0; i < 17500; i++) {
    const x = 32 + 22 * rng(),
      t = rng() * 6.28,
      r = Math.sqrt(rng())
    const z = -5 + 4 * r * Math.sin(t) + 0.72 * Math.cos(1.3 * x)
    const y = -35 + 4.3 * r * Math.cos(t) + 1.16 * Math.sin(x * 0.63)
    xyz.push(x, y, z)
  }
  const upperCount = xyz.length / 3
  for (let i = 0; i < 2400; i++) {
    const a = 6.28 * rng(),
      r = 3 + 6 * rng()
    xyz.push(42 + r * Math.cos(a), -74 + 13 * rng(), -23 + r * Math.sin(a))
  }
  for (let i = 0; i < 7500; i++) {
    const a = rng() * Math.PI * 2,
      r = 4.2 * Math.sqrt(rng())
    const h = (rng() - 0.5) ** 3 * 8
    xyz.push(
      53 + 1.22 * r * Math.cos(a),
      -69 + 2.1 * h + 0.9 * Math.cos(2 * a) + 0.48 * r * Math.sin(a),
      12 + r * Math.sin(a),
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const clock = { value: 0 }
  const wake = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, -10))
  const particles = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { clock, wake: { value: wake } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
    uniform float clock;
    uniform vec4 wake[8];
    varying float glow,swarm;
    void main() {
      float seed=float(gl_VertexID)*2.41;
      vec3 p=position+.13*vec3(sin(clock*.48+seed), cos(clock*.39+seed),sin(seed+clock*.27));
      swarm=step(4.,position.z);
      if(swarm>.5){
        vec3 delta=p-vec3(53.,-69.,12.);
        float phase=.23*clock+.28*delta.y+.19*sin(seed+clock);
        vec2 turn=vec2(cos(phase),sin(phase));
        p.xz=vec2(53.,12.)+mat2(turn.x,turn.y,-turn.y,turn.x)*delta.xz;
        p.y+=.62*sin(.94*delta.x+clock*.79)+.22*cos(seed+clock*2.);
      }
      float d=distance(cameraPosition,p);
      float pulse=0.;
      for(int i=0;i<8;i++){
        vec3 delta=wake[i].xyz-p;
        float age=clock-wake[i].w;
        pulse=max(pulse,(1.-smoothstep(.32,3.,age))*(1.-smoothstep(.0,4.8,dot(delta,delta))));
      }
      float flicker=.5+.5*sin(clock*(1.6+.5*cos(seed))+seed);
      float ripple=.5+.5*cos(1.5*p.x+.7*p.y+clock*.9);
      glow=(.82*pulse*(.3+.7*flicker)+.96*pow(flicker,9.)*(.14+.86*ripple))*exp(-.116*d)*smoothstep(.14,.6,d);
      if(swarm>.5){
        vec3 away=p-cameraPosition;
        p+=away/max(d,.01)*(1.-smoothstep(.25,2.1,d))*(.78+.28*sin(seed));
        float wave=cos(.91*clock+1.4*p.x+.87*p.z+.78*p.y);
        glow=(.05+.32*pow(flicker,5.)+.84*pow(.5+.5*wave,8.)+.9*pulse)*exp(-.14*d);
      }
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp((17.+12.*sin(seed)+17.*pulse+14.*swarm)/max(.1,d),2.,40.);
    }`,
      fragmentShader: `
    varying float glow,swarm;
    void main(){
      vec2 d=gl_PointCoord-.5;
      float r=dot(d,d);
      vec3 fringe=mix(vec3(.015,.42,1.),vec3(.012,.82,.69),swarm);
      gl_FragColor=vec4(fringe*exp(-17.*r)+vec3(.3,1.,.84)*exp(-141.*r),glow);
    }`,
    }),
  )
  scene.add(particles)
  let last = -Infinity
  return (time: number, eye: T.Vector3) => {
    particles.visible = eye.x > 12 && eye.x < 77 && eye.y < -12 && Math.abs(eye.z + 5) < 36
    if (!particles.visible) return
    const upper = eye.y > -52
    const lower = eye.y < -44
    geo.setDrawRange(upper ? 0 : upperCount, lower ? Infinity : upperCount)
    if (time < last || time - last > 3) {
      for (const sample of wake) sample.w = time - 10
      last = -Infinity
    }
    clock.value = time
    if (time - last < 0.34) return
    const prev = wake[0]
    if ((eye.x - prev.x) ** 2 + (eye.y - prev.y) ** 2 + (eye.z - prev.z) ** 2 < 0.012) return
    const sample = wake.pop()!
    wake.unshift(sample.set(eye.x, eye.y, eye.z, time))
    last = time
  }
}
