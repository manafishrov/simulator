import * as T from 'three'
import { Yard, type Point } from './yard.ts'
import { lakeLevel, lowerSpan } from './lowerCave.ts'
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
      gl_PointSize=clamp((16.+10.*sin(seed)+15.*pulse+9.*swarm)/max(.1,d),2.,23.);
    }`,
      fragmentShader: `
    varying float glow,swarm;
    void main(){
      vec2 d=gl_PointCoord-.5;
      float r=dot(d,d);
      vec3 fringe=mix(vec3(.015,.42,1.),vec3(.012,.82,.69),swarm);
      gl_FragColor=vec4(fringe*.43*exp(-27.*r)+vec3(.3,1.,.84)*exp(-158.*r),glow);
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

export function seaPens(scene: T.Object3D, clock: { value: number }) {
  const random = randomSequence(625)
  const colonies = [
    [35, -10],
    [39, -3],
    [32, -15],
    [45, -23],
    [38, -26],
    [52, -16],
    [56, -19],
    [56, -25],
    [60, -31],
    [69, -31],
    [74, -25],
    [73, -18],
    [80, -14],
    [78, -8],
    [53, 10],
    [43, 5],
  ]
  const feather = new Yard()
  feather.rod(0x451546, [0, -0.14, 0], [0, 1, 0], 0.014)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 23; i++) {
      const u = i / 23,
        y = 0.18 + 0.79 * u
      const reach = (0.032 + 0.117 * Math.sin(u * 2.85 + 0.28)) * (1 - u ** 4)
      const base: Point = [0, y, 0]
      const outer: Point = [side * reach, y + 0.064, 0.024 * Math.sin(i * 2.1)]
      const tip: Point = [side * reach * 0.86, y + 0.093, outer[2] + 0.014]
      feather.panel(base, outer, tip, [0, y + 0.03, 0], 0xab4d72, false)
      for (let k = 0; k < 4; k++) {
        const t = k / 4
        const h = outer[1] + t * 0.036
        feather.face(
          [outer[0], h, outer[2] + 0.014 * t],
          [outer[0] + 0.024 * side, h + 0.012, outer[2] + 0.009],
          [outer[0] * 0.92, h + 0.01, outer[2] + 0.014 * t],
          0xffeefc,
          false,
        )
      }
    }
  }
  const geometry = feather.meshGeometry()
  const vertexShader = `
    uniform float clock;
    varying vec3 glow;
    varying vec2 offset;
    void main(){
      vec3 base=instanceMatrix[3].xyz;
      float seed=dot(base.xz,vec2(4.7,2.4));
      vec3 local=position;
      #ifdef HALO
        local=vec3(0.,.64,0.);
        offset=position.xy;
      #endif
      float t=local.y;
      vec3 p=(instanceMatrix*vec4(local,1.)).xyz;
      p.xz+=t*t*vec2(.077+.058*sin(clock*1.3+base.z+t),.05*cos(.9*clock+base.x+seed));
      float d=distance(p,cameraPosition);
      float pulse=.5+.5*cos(1.7*clock-4.6*t+base.x*1.42+base.z*.85);
      float response=1.-smoothstep(.5,3.6,d);
      float light=(.46+response*.84+1.65*pow(pulse,5.))*smoothstep(.02,.6,t);
      vec3 tint=mix(vec3(.23,.049,1.),vec3(1.,.024,.32),.5+.5*sin(base.z*.95+.24*seed));
      float falloff=exp(-.135*d)*(1.-smoothstep(12.,15.,d));
      vec4 view=viewMatrix*vec4(p,1.);
      #ifdef HALO
        view.xy+=offset*(length(instanceMatrix[1].xyz)*.65+.09);
        glow=tint*light*falloff*.29*smoothstep(.1,.65,d);
      #else
        glow=(tint*(.24+color.r)+vec3(.09,.45,.58)*color.g)*light*falloff;
      #endif
      gl_Position=projectionMatrix*view;
    }`
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { clock },
    vertexShader,
    fragmentShader: `
    varying vec3 glow;
    void main(){
      gl_FragColor=vec4(glow,1.);
      #include <colorspace_fragment>
    }`,
  })
  const halo = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    defines: { HALO: 1 },
    uniforms: { clock },
    vertexShader,
    fragmentShader: `
    varying vec3 glow;
    varying vec2 offset;
    void main(){
      gl_FragColor=vec4(glow,exp(-5.*dot(offset,offset)));
    }`,
  })
  const pens = new T.InstancedMesh(geometry, material, colonies.length * 24)
  const halos = new T.InstancedMesh(new T.PlaneGeometry(2, 2), halo, pens.count)
  const pose = new T.Object3D()
  let count = 0
  for (const [cx, cz] of colonies) {
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        d = 1.94 * Math.sqrt(random())
      const x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d
      const { low, high } = lowerSpan(x, z)
      if (high - low < 1.8 || low < lakeLevel - 0.1) continue
      pose.position.set(x, low, z)
      pose.rotation.set(0.37 * random() - 0.19, random() * Math.PI, 0.52 * random() - 0.26)
      pose.scale.setScalar(0.26 + 0.79 * random() ** 2)
      pose.updateMatrix()
      halos.setMatrixAt(count, pose.matrix)
      pens.setMatrixAt(count++, pose.matrix)
    }
  }
  pens.count = halos.count = count
  scene.add(pens, halos)
  return [pens, halos]
}
