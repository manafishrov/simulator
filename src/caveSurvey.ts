import * as T from 'three'
import { lakeLevel, lowerSpan } from './lowerCave.ts'
import { randomSequence, rockRadius } from './terrain.ts'
import { Yard, type Point } from './yard.ts'
import type { WreckContacts } from './contacts.ts'

export function caveFormations(contacts: WreckContacts) {
  const m = new Yard(),
    random = randomSequence(172)
  function flute(x: number, z: number, y: number, length: number, r: number) {
    const rings: Point[][] = []
    const twist = random() * 6.28
    const faces = 10
    for (let j = 0; j <= 12; j++) {
      const u = j / 12
      const width =
        r *
        (0.012 + 0.68 * (1 - u) ** 3 + 0.56 * (1 - u) ** 0.64) *
        (1 + 0.11 * Math.sin(12 * u + twist) + 0.064 * Math.sin(38 * u + twist))
      const section: Point[] = []
      for (let i = 0; i < faces; i++) {
        const a = (i * 2 * Math.PI) / faces
        const d =
          width * (0.85 + 0.18 * Math.sin(4 * a + twist + u) + 0.07 * Math.sin(7 * a + u * 13))
        section.push([
          x + Math.cos(a) * d + 0.25 * r * Math.sin(u * 4 + twist),
          y + length * u,
          z + Math.sin(a) * d + 0.21 * r * Math.cos(u * 7 + twist),
        ])
      }
      rings.push(section)
    }
    m.skin(rings, (_, side) => [0xd3ad79, 0xf6dfbb, 0xceaa85, 0xbfa078][side % 4])
  }
  for (const [x, z] of [
    [37, -26],
    [40, -19],
    [45, -27],
    [47, -22],
    [35, -17],
    [45, -18],
    [42, -29],
    [49, 9],
    [54, 15],
    [57, 8],
    [46, 14],
  ]) {
    const { low, high } = lowerSpan(x, z)
    const h = high - low
    if (h < 3) continue
    const r = 1.14 + random() * 0.76
    flute(x, z, low - 0.55, h + 0.9, r)
    flute(x, z, high + 0.64, -h * 0.76, r * 1.2)
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        d = r * (0.48 + random() * 0.87)
      const u = x + d * Math.cos(a),
        v = z + d * Math.sin(a)
      const gap = lowerSpan(u, v)
      if (gap.high - gap.low < 2) continue
      const down = i % 3 !== 0
      const height = (gap.high - gap.low) * (0.12 + 0.6 * random() ** 2)
      flute(
        u,
        v,
        down ? gap.high + 0.55 : gap.low - 0.55,
        (down ? -1 : 1) * (height + 0.55),
        r * (0.15 + 0.42 * random()),
      )
    }
  }
  const stone = new T.IcosahedronGeometry(1)
  for (let i = 0; i < 2000; i++) {
    const x = 27 + 60 * random(),
      z = -34 + 53 * random()
    const { low, high } = lowerSpan(x, z)
    if (high - low < 1) continue
    const shore = Math.abs(low - lakeLevel) < 1.5
    if (!shore && random() > 0.38) continue
    const r = shore ? 0.22 + random() ** 2 * 1.1 : 0.12 + random() ** 3 * 0.7
    const shape = stone
      .clone()
      .scale(r, r * (0.31 + 0.62 * random()), r * (0.61 + 0.71 * random()))
      .rotateZ(0.48 * random() - 0.24)
      .rotateY(6.28 * random())
    m.part(shape, shore ? 0xb09f7d : 0x7e7262, [x, low - 0.08 * r, z], r > 0.28)
    if (!shore) continue
    for (let j = 0; j < 14; j++) {
      const a = random() * 6.28,
        d = 0.65 * r + 0.45 * random()
      const u = x + Math.sin(a) * d,
        v = z + Math.cos(a) * d
      const h = 0.04 + random() * 0.14
      const shell = stone
        .clone()
        .scale(h * 0.39, h, h * 0.65)
        .rotateZ(0.95 * random())
        .rotateY(a)
      m.part(shell, j % 4 === 0 ? 0xe6daab : 0x423c38, [u, lowerSpan(u, v).low + 0.31 * h, v])
    }
  }
  const ledge = new T.IcosahedronGeometry(1, 1)
  const p = ledge.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = rockRadius(x, y, z)
    p.setXYZ(i, r * x, r * y, r * z)
  }
  for (const center of [37, 76]) {
    for (let i = 0; i < 80; i++) {
      const a = 2.4 * i,
        d = 3.7 + random() * 1.8
      const x = center + d * Math.cos(a),
        z = -6 + d * Math.sin(a)
      const { low, high } = lowerSpan(x, z)
      if (high - low < 2) continue
      const r = 0.54 + 0.89 * random()
      const slab = ledge
        .clone()
        .scale(1.25 * r, 0.49 * r, r)
        .rotateZ(0.55 * random() - 0.24)
        .rotateY(-a)
      m.part(slab, 0x847764, [x, high + 0.06, z], true)
    }
  }
  const arch: Point[][] = []
  for (let i = 0; i <= 42; i++) {
    const t = (i - 21) / 21
    const z = -23 + 7.7 * t
    const x = 65 + 0.86 * Math.sin(t * 3.8) + 0.29 * Math.cos(t * 9)
    const y = -81.5 - 10.4 * t ** 4 + 0.32 * Math.sin(6 * t) - 0.19 * Math.cos(15 * t)
    const section: Point[] = []
    for (let j = 0; j < 18; j++) {
      const a = (j * Math.PI) / 9
      const r =
        1.38 +
        1.65 * t ** 4 +
        0.27 * Math.sin(a * 4 + 3 * t) +
        0.16 * Math.sin(7 * a - 8 * t) +
        0.29 * random()
      section.push([
        x + r * Math.cos(a),
        y + r * Math.sin(a) * (1 + 2.3 * t ** 6),
        z + Math.sin(a) * t * 1.28,
      ])
    }
    arch.push(section)
  }
  m.skin(arch, (i, j) => [0x897963, 0x938676, 0x726756, 0x80756b][(j + Math.floor(i / 11)) % 4])
  for (const section of arch.slice(2, -2)) {
    const [x, y, z] = section[12 + Math.floor(random() * 4)]
    const size = 0.12 + random() ** 2 * 0.52
    flute(x, z, y + 0.55, -(0.89 + size * (2.6 + random())), size)
  }
  for (let i = 0; i < 130; i++) {
    const section = arch[Math.floor(random() * arch.length)]
    const [x, y, z] =
      section[random() > 0.5 ? Math.floor(random() * 4) : 7 + Math.floor(random() * 4)]
    const r = 0.18 + random() ** 2 * 1.25
    const outcrop = ledge
      .clone()
      .scale(r, 0.54 * r, r * 1.23)
      .rotateZ(random() * 0.42 - 0.15)
      .rotateX((0.6 * (z + 23)) / 7)
    m.part(outcrop, 0x918976, [x, y, z], r > 0.3)
  }
  return m.finish(contacts)
}

export function deepWater(
  scene: T.Object3D,
  clock: { value: number },
  swell: { value: T.Texture },
) {
  const vents = [
    new T.Vector2(60, -25),
    new T.Vector2(68, -19),
    new T.Vector2(70, -26),
    new T.Vector2(63, -29),
  ]
  const pool = new T.Mesh(
    new T.PlaneGeometry(26, 21).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { clock, swell, vents: { value: vents } },
      vertexShader: `
      varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
      fragmentShader: `
      uniform float clock;
      uniform sampler2D swell;
      varying vec3 point;
      uniform vec2 vents[4];
      float disturbance(vec2 q) {
        float r=length(q);
        return sin(19.*r-3.*clock)*exp(-r*1.9);
      }
      void main(){
        vec2 p=point.xz-vec2(65.,-23.);
        vec3 eye=cameraPosition-point;
        float d=length(eye);
        float surge=exp(-.85*abs(eye.y))*disturbance(eye.xz);
        for(int i=0;i<4;i++)surge+=disturbance(point.xz-vents[i]);
        vec2 uv=p*vec2(.035,.058);
        vec2 drift=clock*vec2(.003,-.004);
        vec2 twist=vec2(texture2D(swell,uv+drift).r,texture2D(swell,uv.yx-drift+.47).r)-.5;
        float lobe=texture2D(swell,uv.yx*1.32+.15*twist-drift).r;
        float folds=texture2D(swell,uv*3.6+.13*lobe+drift*.7).r;
        float grain=texture2D(swell,uv.yx*7.+.08*folds-drift).r;
        float fog=smoothstep(.23,.83,lobe*.73+folds*.27);
        vec3 n=normalize(vec3(twist.x*.22+surge*.35,1.,(grain-.5)*.11));
        float sheen=pow(max(0.,1.-abs(dot(n,normalize(eye)))),3.);
        float shore=smoothstep(.45,1.,length(p/vec2(10.,8.5))+.18*(lobe-.5));
        float curls=exp(-16.*abs(lobe+.14*folds+.07*grain-.61));
        vec3 color=mix(vec3(.0008,.003,.009),vec3(.011,.054,.077),fog);
        color+=vec3(.022,.082,.097)*curls*(.39+grain);
        color+=vec3(.039,.24,.23)*shore*(.28+fog);
        color+=vec3(.09,.23,.24)*(sheen*(.45+.72*fog)+abs(surge));
        float shadow=exp(-.31*pow(abs(p.x-.86*sin(.5*p.y)),2.));
        color*=1.-.68*shadow;
        gl_FragColor=vec4(color,(.83+.15*sheen)*exp(-.034*d)*smoothstep(.04,.34,abs(eye.y)));
        #include <colorspace_fragment>
      }`,
    }),
  )
  pool.position.set(65, lakeLevel, -23)
  const random = randomSequence(397),
    p: number[] = []
  for (const { x, y: z } of vents) {
    for (let i = 0; i < 165; i++) {
      const phi = 6.28 * random(),
        r = 0.29 * random() ** 2
      p.push(x + r * Math.cos(phi), random(), z + r * Math.sin(phi))
    }
  }
  const shape = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const seeps = new T.Points(
    shape,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock },
      vertexShader: `
      uniform float clock;
      varying float fade;
      void main(){
        float seed=float(gl_VertexID)*14.41;
        float h=fract(position.y+clock*(.065+.018*sin(seed)));
        vec3 q=vec3(position.x,-93.+h*12.,position.z);
        q.xz+=(.06+.4*h)*vec2(sin(seed+q.y*3.),cos(seed+q.y*2.)) + vec2(h*h,.0);
        vec4 eye=viewMatrix*vec4(q,1.);
        fade=exp(-length(eye.xyz)*.149)*(1.-smoothstep(.36,.97,h))*(.7+.3*sin(clock*3.+seed));
        gl_PointSize=clamp((18.+8.*cos(seed))/max(.2,-eye.z),1.,24.);
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying float fade;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(p)-.33;
        float edge=exp(-135.*d*d);
        gl_FragColor=vec4(.58,.91,1.,fade*(edge+.7*exp(-45.*dot(p+.16,p+.16))));
      }`,
    }),
  )
  seeps.frustumCulled = false
  scene.add(pool, seeps)
  return (eye: T.Vector3) => {
    pool.visible = seeps.visible =
      eye.y < -63 && Math.abs(eye.x - 65) < 34 && Math.abs(eye.z + 23) < 32
  }
}
