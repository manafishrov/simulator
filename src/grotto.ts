import * as T from 'three'
import {
  folds,
  nearWreck,
  ceiling,
  columns,
  crown,
  floorAt,
  headland,
  randomSequence,
  rows,
  skylights,
} from './terrain.ts'

// Split the headland into tiles so only nearby rock faces reach the GPU.
function cliffs(scene: T.Object3D, material: T.Material) {
  const tiles: T.Mesh[] = []
  const stride = 32
  for (let v = 0; v < rows - 1; v += stride) {
    for (let u = 0; u < columns - 1; u += stride) {
      const w = Math.min(stride, columns - 1 - u),
        h = Math.min(stride, rows - 1 - v)
      const p: number[] = [],
        faces: number[] = [],
        colors: number[] = []
      for (const layer of [ceiling, crown]) {
        for (let j = 0; j <= h; j++) {
          for (let i = 0; i <= w; i++) {
            const k = u + i + columns * (v + j),
              a = p.length / 3,
              b = a + w + 1
            const y = layer[k]
            p.push(headland.x + (u + i) * headland.step, y, headland.z + (v + j) * headland.step)
            const grain = 0.7 + 0.27 * Math.sin(y * 6 + 0.44 * (i + u) + 0.29 * (j + v))
            const calcite = layer === ceiling && y > -11 && y < -5 ? 0.19 : 0
            colors.push(
              (0.22 + calcite) * grain,
              (0.2 + calcite) * grain,
              (0.16 + calcite * 0.78) * grain,
            )
            if (i === w || j === h) continue
            const solid = (n: number) => crown[n] > ceiling[n]
            const top = layer === crown
            if (solid(k) || solid(k + 1) || solid(k + columns))
              faces.push(a, top ? b : a + 1, top ? a + 1 : b)
            if (solid(k + 1) || solid(k + columns) || solid(k + columns + 1))
              faces.push(b + 1, top ? a + 1 : b, top ? b : a + 1)
          }
        }
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geometry.setIndex(faces)
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      const tile = new T.Mesh(geometry, material)
      scene.add(tile)
      tiles.push(tile)
    }
  }
  return (eye: T.Vector3) => {
    for (const tile of tiles) tile.visible = tile.geometry.boundingSphere!.distanceToPoint(eye) < 24
  }
}

// Fluted calcite fringes on the larger ridges of the collision surface.
// The ribs follow the taper of the underlying rock and stop above its tip.
export function flowstone(scene: T.Object3D, material: T.Material) {
  const shape = new T.LatheGeometry(
    [
      [0.012, 0],
      [0.054, 0.12],
      [0.074, 0.46],
      [0.125, 0.71],
      [0.23, 0.92],
      [0.36, 1],
    ].map(([r, h]) => new T.Vector2(r, h)),
    8,
  )
  const p = shape.getAttribute('position')
  const color = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3)
  for (let i = 0; i < p.count; i++) {
    const tone = 0.66 - 0.29 * p.getY(i)
    color.setXYZ(i, tone, tone * 0.86, tone * 0.64)
  }
  shape.setAttribute('color', color)
  const fringe = new T.InstancedMesh(shape, material, folds.length * 5)
  const rng = randomSequence(6225),
    transform = new T.Matrix4()
  let count = 0
  for (const [x, y, z, h] of folds) {
    if (h < 1) continue
    for (let i = 0; i < 5; i++) {
      const d = 0.14 + rng() * 0.4,
        a = rng() * 6.28
      const length = h * (1 - 0.63 * d) * (0.64 + rng() * 0.33)
      const radius = 0.38 + 0.65 * rng()
      transform.makeScale(radius, length + 0.35, radius)
      transform.setPosition(x + Math.sin(a) * d, y - length, z + Math.cos(a) * d)
      fringe.setMatrixAt(count++, transform)
    }
  }
  fringe.count = count
  scene.add(fringe)
  return fringe
}

// Cold-water sponge beds in the sheltered reaches. Each colony has its own
// palette and size distribution, from low rust-coloured cups to tall ivory tubes.
function sponges(scene: T.Object3D, material: T.Material) {
  const rng = randomSequence(482)
  const profile = [
    [0, 0],
    [0.08, 0],
    [0.067, 0.36],
    [0.123, 0.6],
    [0.112, 0.67],
    [0.084, 0.65],
    [0.069, 0.52],
    [0, 0.47],
  ]
  const shape = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    7,
  )
  const colors = new T.Float32BufferAttribute(
    new Float32Array(shape.attributes.position.count * 3),
    3,
  )
  for (let i = 0; i < colors.count; i++) {
    const t = i % profile.length
    const shade = [0.19, 0.26, 0.58, 0.96, 1.2, 0.73, 0.22, 0.04][t]
    colors.setXYZ(i, shade, shade, shade)
  }
  shape.setAttribute('color', colors)
  const pose = new T.Object3D(),
    color = new T.Color()
  const beds: T.InstancedMesh[] = []
  for (const [x, z, spread, tint, size] of [
    [35, -4, 8, 0xcd7534, 0.71],
    [58, 17, 10, 0xe19d53, 1.08],
    [70, -49, 6, 0xe5b569, 1.5],
    [48, 39, 6, 0xc9562d, 1.8],
    [122, -2, 7, 0xef9049, 1.7],
    [65, -24, 10, 0xd7ccaf, 1.7],
    [82, -4, 8, 0x963c25, 0.94],
    [104, -9, 8, 0xe3c696, 1.27],
    [-175, 82, 6, 0xe79b34, 0.88],
    [77, -89, 7, 0xc96347, 1.4],
    [-181, 63, 8, 0xe1c890, 1.3],
    [-88, -128, 11, 0xec8c47, 0.8],
    [72, 101, 9, 0xb9735d, 1.25],
    [-14, -193, 10, 0xeacc8a, 1.68],
    [-1, 166, 9, 0xa5412b, 1.52],
    [-93, 146, 12, 0xd0b99e, 1.83],
    [3, 37, 11, 0xec7742, 1.14],
    [-2, 59, 14, 0xeacf86, 1.37],
    [3, 83, 14, 0xa13d2c, 1.56],
    [-1, 110, 16, 0xe7ae5b, 1.64],
    [5, 131, 14, 0xb84641, 1.66],
  ]) {
    const bed = new T.InstancedMesh(shape, material, 240)
    let count = 0
    for (let i = 0; i < 40; i++) {
      const a = rng() * Math.PI * 2,
        d = spread * Math.sqrt(rng())
      for (let j = 0; j < 6; j++) {
        const px = x + d * Math.sin(a) + rng() - 0.5,
          pz = z + d * Math.cos(a) + rng() - 0.5
        if (nearWreck(px, pz)) continue
        pose.position.set(px, floorAt(px, pz) - 0.08, pz)
        pose.rotation.set(0.7 - rng() * 1.4, rng() * 6.28, 0.58 - rng() * 1.16)
        pose.scale.setScalar((0.33 + rng()) * size)
        pose.updateMatrix()
        bed.setMatrixAt(count, pose.matrix)
        bed.setColorAt(count++, color.setHex(tint).multiplyScalar(0.35 + 0.64 * rng()))
      }
    }
    bed.count = count
    bed.computeBoundingSphere()
    scene.add(bed)
    beds.push(bed)
  }
  return (eye: T.Vector3) => {
    for (const bed of beds)
      bed.visible = eye.y < -1 && bed.boundingSphere!.distanceToPoint(eye) < 13
  }
}

// Narrow shafts of daylight follow the actual holes in the roof. Suspended
// sediment drifts down through them. Gas rises from fissures in the north trench.
function plumes(scene: T.Object3D) {
  const rng = randomSequence(917)
  const positions: number[] = [],
    data: number[] = []
  const time = { value: 0 }
  for (const [x, z, r] of [...skylights, [29, -179, -0.26], [30, -178, -0.36], [31, -177, -0.19]]) {
    const bottom = floorAt(x, z)
    const top = r > 0 ? -0.5 : bottom + 14
    for (let i = 0; i < 490; i++) {
      const a = rng() * 6.28,
        d = Math.sqrt(rng()) * Math.abs(r)
      positions.push(x + Math.sin(a) * d, bottom, z + Math.cos(a) * d)
      data.push(top - bottom, rng(), r > 0 ? 1 : -1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('drift', new T.Float32BufferAttribute(data, 3))
  const particles = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      attribute vec3 drift;
      uniform float time;
      varying float opacity, light;
      void main(){
        float seed = float(gl_VertexID)*31.41;
        float h = fract(drift.y + (drift.z < 0. ? .55+.21*sin(seed) : -.078)*time/drift.x);
        vec3 p = position;
        p.y += h*drift.x;
        p.xz += vec2(sin(seed+p.y+time),cos(p.y+seed+time*.63))*(.04+.2*h);
        light = step(0.,drift.z);
        p.xz += vec2(.24,.16)*mix(h*3.,-p.y,light);
        vec4 eye = viewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*eye;
        gl_PointSize = clamp(mix(11.+7.*sin(seed),4.,light)/max(.1,-eye.z),1.,24.);
        opacity = smoothstep(0.,.1,h)*(1.-smoothstep(.84,1.,h))*exp(-.17*length(eye.xyz));
      }`,
      fragmentShader: `
      varying float opacity, light;
      void main(){
        vec2 p = gl_PointCoord-.5;
        float d = length(p);
        float rim = exp(-180.*(d-.355)*(d-.355));
        float glint = exp(-89.*dot(p+.19,p+.19));
        gl_FragColor = vec4(.62,.89,1.,opacity*mix(.48*rim+glint,.47*exp(-9.*d*d),light));
      }`,
    }),
  )
  particles.frustumCulled = false
  scene.add(particles)
  return (t: number, eye: T.Vector3) => {
    time.value = t
    particles.visible = eye.x > 13 && eye.y < -1
  }
}

export function createGrotto(scene: T.Object3D, material: T.Material, spongeMaterial: T.Material) {
  const rocks = cliffs(scene, material)
  const bubbles = plumes(scene)
  const colonies = sponges(scene, spongeMaterial)
  return (time: number, eye: T.Vector3) => {
    rocks(eye)
    bubbles(time, eye)
    colonies(eye)
  }
}
