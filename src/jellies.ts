import * as T from 'three'
import type { WaterUniforms } from './ocean'

// A small drift of moon jellies. One mesh contains the scalloped bell and
// four rippled oral arms. Each animal contracts at a different phase.
export function addJellies(scene: T.Object3D, water: WaterUniforms) {
  const bell = new T.BufferGeometry()
  const positions: number[] = [], coords: number[] = [], faces: number[] = []
  function vertex(x: number, y: number, z: number, u: number, v: number, stride: number, quad: boolean) {
    const n = positions.length / 3
    positions.push(x, y, z)
    coords.push(u, v)
    if (quad) faces.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1)
  }
  const turn = 2 * Math.PI
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    for (let j = 0; j <= 64; j++) {
      const a = j * turn / 64
      const r = Math.sin(1.8 * t) * (1 - .03 * Math.cos(a * 8) * t ** 6)
      const y = .54 * Math.cos(t * 1.8) + .041 * Math.sin(a * 16) * t ** 6
      vertex(r * Math.cos(a), y, r * Math.sin(a), a, t, 65, i * j > 0)
    }
  }
  for (let arm = 0; arm < 4; arm++) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      for (let j = 0; j < 5; j++) {
        const u = j / 2 - 1
        const a = arm * Math.PI / 2 + t * 2 + u * .52
        const r = .24 + t * .12 + .085 * Math.sin(28 * t + 3 * u + arm)
        vertex(r * Math.cos(a), .18 - t * (1.35 + arm * .12), r * Math.sin(a), u, -t - 1, 5, i * j > 0)
      }
    }
  }
  bell.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  bell.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  bell.setIndex(faces)
  const material = new T.ShaderMaterial({
    uniforms: { clock: water.clock, drift: water.drift },
    transparent: true, forceSinglePass: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      uniform float clock;
      uniform vec3 drift;
      varying vec2 local;
      varying vec3 eye;
      void main() {
        local = uv;
        vec3 p = position;
        float phase = float(gl_InstanceID) * 2.37;
        float cycle = clock * (2.8 + .23 * sin(phase)) + phase;
        float squeeze = pow(.5 + .5 * cos(cycle), 3.);
        float tail = max(0., -p.y);
        p.xz *= 1. - .23 * squeeze;
        p.y += .17 * squeeze * p.y + .31 * sin(cycle - .7);
        p.xz += tail * (.13 * vec2(sin(cycle - tail),cos(cycle - tail)) + drift.xz);
        vec4 world = instanceMatrix * vec4(p, 1.);
        world.xz += drift.xz * (3. * sin(clock * .23 + phase)) + .18 * vec2(sin(clock*.37 + phase), cos(phase + clock*.17));
        world.y += .17 * sin(phase + clock * .46);
        eye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 eye;
      void main() {
        float d = length(eye);
        float t = local.y;
        float alpha;
        if (t < 0.) {
          alpha = (.12 + .26 * pow(abs(local.x), 3.)) * smoothstep(-2., -1.6, t);
        } else {
          vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
          float rim = 1. - abs(dot(n, normalize(eye)));
          float rays = pow(.5 + .5 * cos(local.x * 32. + sin(t * 6.)), 8.);
          vec2 lobe = abs(vec2(sin(local.x), cos(local.x))) * t;
          float ring = 1. - smoothstep(.012, .045, abs(length(lobe - .18) - .122));
          alpha = .046 + .47 * rim * rim + .17 * rays * t + .28 * ring + .31 * smoothstep(.88, .99, t);
        }
        vec3 pearl = mix(vec3(.74,.31,.81), vec3(.42,.88,1.), smoothstep(-.7,1.,t));
        gl_FragColor = vec4(pearl, alpha * smoothstep(.1,.65,d) * exp(-.09*d));
      }`,
  })
  const animals = [
    [1.26, -5.45, -2.45, .17], [1.88, -5.12, -3.34, .114], [1.84, -5.91, -3.9, .13],
    [-1.38, -4.93, -8.8, .18], [-1.25, -4.22, -9.5, .14], [-2.12, -5.02, -10, .102],
  ]
  // A bloom collects in the still water in the last chamber.
  for (let i = 0; i < 26; i++) {
    animals.push([104+4.6*Math.sin(i*5.41),-6.1-i%7, -9+5.4*Math.cos(i*3.72),.13+.035*(i%6)])
  }
  // A single bounding volume spanning both blooms used to submit the
  // entire cave population from the kelp channel, twice for transparency.
  for (const batch of [animals.slice(0,6),animals.slice(6)]) {
    const group = new T.InstancedMesh(bell, material, batch.length)
    const matrix = new T.Matrix4(), scale = new T.Vector3()
    batch.forEach(([x, y, z, r], i) => {
      matrix.makeRotationZ(.32 * Math.cos(i * 1.7)).scale(scale.setScalar(r)).setPosition(x, y, z)
      group.setMatrixAt(i, matrix)
    })
    group.computeBoundingSphere()
    group.boundingSphere!.radius += 4
    scene.add(group)
  }
}
