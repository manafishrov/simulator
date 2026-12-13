import * as T from 'three'
import type { WaterUniforms } from './ocean'

// A small drift of moon jellies. One mesh contains the scalloped bell and
// four rippled oral arms. Each animal contracts at a different phase.
export function addJellies(scene: T.Object3D, water: Pick<WaterUniforms, 'clock' | 'drift'>) {
  const bell = new T.BufferGeometry()
  const positions: number[] = [],
    coords: number[] = [],
    faces: number[] = []
  function vertex(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    stride: number,
    quad: boolean,
  ) {
    const n = positions.length / 3
    positions.push(x, y, z)
    coords.push(u, v)
    if (quad) faces.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1)
  }
  const turn = 2 * Math.PI
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    for (let j = 0; j <= 64; j++) {
      const a = (j * turn) / 64
      const r = Math.sin(1.8 * t) * (1 - 0.03 * Math.cos(a * 8) * t ** 6)
      const y = 0.54 * Math.cos(t * 1.8) + 0.041 * Math.sin(a * 16) * t ** 6
      vertex(r * Math.cos(a), y, r * Math.sin(a), a, t, 65, i * j > 0)
    }
  }
  for (let arm = 0; arm < 4; arm++) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      for (let j = 0; j < 5; j++) {
        const u = j / 2 - 1
        const a = (arm * Math.PI) / 2 + t * 2 + u * 0.52
        const r = 0.24 + t * 0.12 + 0.085 * Math.sin(28 * t + 3 * u + arm)
        vertex(
          r * Math.cos(a),
          0.18 - t * (1.35 + arm * 0.12),
          r * Math.sin(a),
          u,
          -t - 1,
          5,
          i * j > 0,
        )
      }
    }
  }
  // Fine marginal tentacles taper independently of the broader oral arms.
  // Each pair starts on the same scalloped edge as the bell.
  for (let j = 0; j < 48; j++) {
    const a = (j * turn) / 48,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const reach = 0.18 + 0.19 * (0.5 + 0.5 * Math.sin(j * 18.3))
    for (let i = 0; i <= 5; i++) {
      const t = i / 5
      const r = Math.sin(1.8) * (1 - 0.03 * Math.cos(a * 8)) + 0.062 * Math.sin(t * 3.3)
      const y = 0.54 * Math.cos(1.8) + 0.041 * Math.sin(a * 16) - reach * t
      for (const side of [-1, 1]) {
        const w = 0.008 * side * (1 - 0.73 * t) + 0.041 * t * Math.sin(5 * t + j)
        vertex(r * dx - w * dz, y, r * dz + w * dx, side, -3 - t, 2, i > 0 && side === 1)
      }
    }
  }
  bell.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  bell.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  bell.setIndex(faces)
  const material = new T.ShaderMaterial({
    uniforms: { clock: water.clock, drift: water.drift },
    transparent: true,
    forceSinglePass: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float clock;
      uniform vec3 drift;
      varying vec2 local;
      varying vec3 eye;
      varying float golden;
      void main() {
        golden = step(90.,instanceMatrix[3].x);
        local = uv;
        vec3 p = position;
        float phase = float(gl_InstanceID) * 2.37;
        float cycle = clock * (2.8 + .23 * sin(phase)) + phase;
        float squeeze = pow(.5 + .5 * cos(cycle), 3.);
        float tail = max(0., -p.y);
        p.xz *= 1. - (.12+.15*smoothstep(.03,.91,length(position.xz))) * squeeze;
        p.y += .075*squeeze*smoothstep(.4,.98,length(position.xz));
        p.y += .17 * squeeze * p.y + .31 * sin(cycle - .7);
        p.xz += tail * (.13 * vec2(sin(cycle - tail),cos(cycle - tail)) + drift.xz);
        vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.);
        world.xz += drift.xz * (3. * sin(clock * .23 + phase)) + .18 * vec2(sin(clock*.37 + phase), cos(phase + clock*.17));
        world.y += .17 * sin(phase + clock * .46);
        eye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 eye;
      varying float golden;
      void main() {
        float d = length(eye);
        float t = local.y;
        float alpha;
        if (t < -2.5) {
          alpha = .42*smoothstep(-4.,-3.2,t);
        } else if (t < 0.) {
          alpha = (.095 + .22 * pow(abs(local.x), 3.)) * smoothstep(-2., -1.6, t);
        } else {
          vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
          float rim = 1. - abs(dot(n, normalize(eye)));
          float rays = pow(.5 + .5 * cos(local.x * 32. + sin(t * 6.)), 8.);
          vec2 lobe = abs(vec2(sin(local.x), cos(local.x))) * t;
          float ring = 1. - smoothstep(.012, .045, abs(length(lobe - .18) - .122));
          float branches = pow(.5+.5*cos(64.*local.x+.65*sin(t*15.+local.x*8.)),12.);
          alpha = .033 + .33 * rim * rim + .105 * rays * t + .31 * ring
            + .17 * smoothstep(.88, .99, t) + .07*branches*smoothstep(.48,.89,t);
        }
        vec3 pearl = mix(vec3(.78,.56,.68), vec3(.54,.84,.89), smoothstep(-.7,1.,t));
        vec3 honey = mix(vec3(1.,.42,.14),vec3(1.,.78,.4),smoothstep(-.6,.99,t));
        pearl = mix(pearl,honey,golden);
        gl_FragColor = vec4(pearl, alpha * smoothstep(.1,.65,d) * exp(-.09*d));
      }`,
  })
  const animals = [
    [1.26, -5.45, -2.45, 0.17],
    [1.88, -5.12, -3.34, 0.114],
    [1.84, -5.91, -3.9, 0.13],
    [-1.38, -4.93, -8.8, 0.18],
    [-1.25, -4.22, -9.5, 0.14],
    [-2.12, -5.02, -10, 0.102],
  ]
  // A bloom collects in the still water in the last chamber.
  for (let i = 0; i < 44; i++) {
    animals.push([
      104 + 4.6 * Math.sin(i * 5.41),
      -6.1 - (i % 7),
      -9 + 5.4 * Math.cos(i * 3.72),
      0.13 + 0.035 * (i % 6),
    ])
  }
  // A single bounding volume spanning both blooms used to submit the
  // entire cave population from the kelp channel, twice for transparency.
  function school(batch: number[][]) {
    const group = new T.InstancedMesh(bell, material, batch.length)
    const matrix = new T.Matrix4(),
      scale = new T.Vector3()
    batch.forEach(([x, y, z, r], i) => {
      matrix
        .makeRotationZ(0.32 * Math.cos(i * 1.7))
        .scale(scale.setScalar(r))
        .setPosition(x, y, z)
      group.setMatrixAt(i, matrix)
    })
    group.computeBoundingSphere()
    group.boundingSphere!.radius += 4
    scene.add(group)
    return group
  }
  school(animals.slice(0, 6))
  school(animals.slice(6))

  // Moon jellies collect at fronts and travel together with the tide.
  // Cull each bloom as one unit and let the shader handle individual drift.
  const blooms = [
    [-35, -8, -126],
    [-125, -9, 30],
    [55, -13, 173],
  ].map(([x, y, z], index) => {
    const group = school(
      Array.from({ length: 64 }, (_, i) => {
        const a = i * 2.39996 + index
        const r = Math.sqrt(i / 64)
        return [
          7 * r * Math.cos(a),
          2.85 * Math.sin(i * 1.331),
          4 * r * Math.sin(a),
          0.11 + 0.021 * (i % 7),
        ]
      }),
    )
    group.visible = false
    return { group, x, y, z, phase: index * 2.61 }
  })
  return (time: number, eye: T.Vector3) => {
    let inside = false
    for (const { group, x, y, z, phase } of blooms) {
      const t = time * 0.013 + phase
      group.position.set(x + 13 * Math.sin(t), y + 1.2 * Math.cos(2 * t), z + 9 * Math.cos(t))
      const d = group.position.distanceToSquared(eye)
      group.visible = time >= 0 && d < 32 ** 2
      if (group.visible && d < 6 ** 2) inside = true
    }
    return inside
  }
}
