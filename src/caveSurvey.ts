import * as T from 'three'
import { lakeLevel, bypass, lowerSpan, traverse } from './lowerCave.ts'
import { floorAt, randomSequence, rockRadius } from './terrain.ts'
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
        (0.1 +
          0.78 * (1 - u) ** 3 +
          0.38 * (1 - u) +
          0.09 * Math.sin(12 * u + twist) +
          0.047 * Math.sin(32 * u + twist))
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
  return m.finish(contacts)
}

export function markerLine(path: Point[]) {
  return path.map(([x, y, z]) => new T.Vector3(x + 0.8, y - 0.85, z + 0.9))
}

function guide(scene: T.Object3D) {
  const line = new Yard(),
    markers = new Yard()
  for (const path of [traverse, bypass]) {
    const points = markerLine(path)
    if (path === traverse) {
      points.unshift(new T.Vector3(33, floorAt(33, -6), -6))
      points.push(new T.Vector3(72, floorAt(72, -6), -6))
    }
    for (let j = 1; j < points.length; j++) {
      const from = points[j - 1],
        to = points[j]
      const n = Math.ceil(from.distanceTo(to) / 4)
      for (let i = 0; i < n; i++) {
        const a = from.clone().lerp(to, i / n),
          b = from.clone().lerp(to, (i + 1) / n)
        line.rod(0x967f54, a.toArray(), b.toArray(), 0.008)
        const tint = path === traverse ? 0xff9f38 : 0x48c9bb
        markers.rod(tint, a.toArray(), a.clone().lerp(b, 0.042).toArray(), 0.021)
        if (i === 0) {
          const { low } = lowerSpan(a.x, a.z)
          const anchor = a.clone().setY(low)
          if (a.y - low < 7 && a.y > low) line.rod(0x817a66, a.toArray(), anchor.toArray(), 0.014)
          markers.part(new T.SphereGeometry(0.042, 8, 5), 0xd4b581, a.toArray())
        }
      }
    }
  }
  const cord = new T.Mesh(line.meshGeometry(), new T.MeshLambertMaterial({ vertexColors: true }))
  const tags = new T.Mesh(
    markers.meshGeometry(),
    new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x231405 }),
  )
  scene.add(cord, tags)
  return [cord, tags]
}

export function deepWater(
  scene: T.Object3D,
  clock: { value: number },
  swell: { value: T.Texture },
) {
  const line = guide(scene)
  const pool = new T.Mesh(
    new T.PlaneGeometry(26, 21).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { clock, swell },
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
      void main(){
        vec2 p=point.xz-vec2(65.,-23.);
        float t=.009*clock;
        float swellA=texture2D(swell,p*.047+vec2(t,.0)).r;
        float swellB=texture2D(swell,p*.11+vec2(.06*swellA,-t)).r;
        vec3 eye=cameraPosition-point;
        float d=length(eye);
        vec3 n=normalize(vec3(.085*(swellA-.5),1.,.06*(swellB-.5)));
        float sheen=pow(max(0.,1.-abs(dot(n,normalize(eye)))),3.);
        float ripple=.48+.52*cos(11.*swellB+4.*swellA);
        float folds=texture2D(swell,p*.27+.045*swellB+vec2(.0,t)).r;
        ripple*=.24+1.5*folds;
        vec3 color=mix(vec3(.002,.015,.022),vec3(.016,.11,.12),swellB*swellA);
        color+=sheen*vec3(.08,.18,.205)*(.53+.47*ripple);
        color+=vec3(.056,.137,.17)*pow(swellA,3.)*ripple;
        float caustic=pow(.5+.5*cos(swellA*8.+swellB*11.+folds*4.),9.);
        color+=vec3(.006,.013,.014)*caustic;
        float glint=pow(max(0.,dot(normalize(eye),n)),14.);
        color+=vec3(.065,.093,.079)*glint*folds;
        float shore=length(p/vec2(10.,8.5));
        color+=vec3(.062,.19,.165)*smoothstep(.69,1.03,shore+.13*(folds-.5))*pow(folds,2.);
        color*=.55+.72*folds;
        gl_FragColor=vec4(color,(.72+.24*sheen)*exp(-.049*d)*smoothstep(.05,.45,abs(eye.y)));
        #include <colorspace_fragment>
      }`,
    }),
  )
  pool.position.set(65, lakeLevel, -23)
  const random = randomSequence(397),
    p: number[] = []
  for (const [x, z] of [
    [60, -25],
    [68, -19],
    [70, -26],
    [63, -29],
  ]) {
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
    const close = eye.y < -20 && Math.abs(eye.x - 56) < 52 && Math.abs(eye.z + 6) < 44
    for (const mesh of line) mesh.visible = close
    pool.visible = seeps.visible = close && eye.y < -63
  }
}
