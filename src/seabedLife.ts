import * as T from 'three'
import { floorAt, ledges, randomSequence, rocks, wrecks } from './terrain.ts'

export function seaStar() {
  // Rounded, tapering arms with a raised central ridge. The last couple
  // of rings curve down to meet the rock rather than ending in flat spikes.
  const vertices: number[] = [],
    shades: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4
    const x = Math.cos(angle),
      z = Math.sin(angle)
    for (let j = 0; j <= 8; j++) {
      const t = j / 8
      const r = t * (0.94 + 0.06 * Math.sin(4 * i))
      const radius = 0.188 * Math.sqrt(1 - t) * (0.97 - 0.39 * t) + 0.008
      const bend = 0.052 * t * t * Math.cos(5 * t + i)
      for (let k = 0; k < 9; k++) {
        const a = (k * Math.PI) / 8
        const w = radius * Math.cos(a) + bend
        const h = 0.012 + radius * Math.sin(a) * (0.83 + 0.19 * Math.cos(8 * a)) - 0.012 * t * t
        const v = vertices.length / 3
        vertices.push(r * x - w * z, h, r * z + w * x)
        const ridge = 0.39 + 0.59 * Math.sin(a) + 0.14 * Math.cos(a * 4)
        shades.push(ridge, ridge * 0.84, ridge * 0.68)
        if (j && k) indices.push(v - 10, v, v - 9, v - 10, v - 1, v)
      }
    }
  }
  // A rounded disc covers the five arm roots.
  const disc = new T.IcosahedronGeometry(1, 2)
  const p = disc.attributes.position
  for (let i = 0; i < p.count; i++) {
    indices.push(vertices.length / 3)
    vertices.push(p.getX(i) * 0.22, 0.1 + 0.117 * p.getY(i), p.getZ(i) * 0.22)
    shades.push(0.88, 0.72, 0.47)
  }
  disc.dispose()
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}

// Build a single coloured mesh per species. The first UV channel labels
// moving limbs, the second controls how far a joint can move.
type Point = [number, number, number]
function animal() {
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const tint = new T.Color()
  const up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3(),
    q = new T.Quaternion(),
    p = new T.Vector3()
  function vertex(
    x: number,
    y: number,
    z: number,
    color: number,
    tone: number,
    limb: number,
    weight: number,
  ) {
    positions.push(x, y, z)
    tint.setHex(color).multiplyScalar(tone)
    colors.push(tint.r, tint.g, tint.b)
    uv.push(limb, weight)
  }
  function oval(
    [x, y, z]: Point,
    [rx, ry, rz]: Point,
    color: number,
    detail = 0,
    limb = 0,
    weight = 0,
  ) {
    const shape = new T.IcosahedronGeometry(1, detail)
    const a = shape.attributes.position
    for (let i = 0; i < a.count; i++) {
      indices.push(positions.length / 3)
      vertex(
        x + rx * a.getX(i),
        y + ry * a.getY(i),
        z + rz * a.getZ(i),
        color,
        0.82 + 0.39 * a.getY(i),
        limb,
        weight,
      )
    }
    shape.dispose()
  }
  function segment(
    a: Point,
    b: Point,
    r: number,
    end: number,
    color: number,
    limb = 0,
    from = 0,
    to = 0,
    sides = 5,
  ) {
    q.setFromUnitVectors(up, axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())
    const base = positions.length / 3
    for (let i = 0; i < sides; i++) {
      const angle = (i * Math.PI * 2) / sides
      p.set(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(q)
      for (const [v, w, t] of [
        [a, r, from],
        [b, end, to],
      ] as const)
        vertex(v[0] + p.x * w, v[1] + p.y * w, v[2] + p.z * w, color, 0.87 + 0.3 * p.y, limb, t)
      const j = base + i * 2,
        k = base + ((i + 1) % sides) * 2
      indices.push(j, k, j + 1, k, k + 1, j + 1)
    }
  }
  function finish() {
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    shape.setIndex(indices)
    shape.computeVertexNormals()
    return shape
  }
  return { oval, segment, finish }
}

function crab() {
  const { oval, segment, finish } = animal()
  oval([0, 0.058, 0], [0.105, 0.041, 0.079], 0xb6512b, 2)
  oval([0, 0.039, 0.012], [0.09, 0.022, 0.068], 0xf1c096, 1)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const limb = s * (i + 1),
        z = 0.052 - i * 0.03
      const reach = 0.206 - 0.009 * (i - 1) ** 2
      const knee: Point = [s * reach * 0.76, 0.081 - i * 0.004, z * 1.91 - 0.018]
      const ankle: Point = [s * reach, 0.029, z * 2.4 - 0.031]
      segment([s * 0.058, 0.045, z], knee, 0.014, 0.009, 0xc65a29, limb, 0, 0.41)
      segment(knee, ankle, 0.011, 0.006, 0xe99554, limb, 0.41, 0.87)
      segment(
        ankle,
        [s * (reach - 0.012), -0.005, z * 2.62 - 0.036],
        0.007,
        0.0005,
        0x68271b,
        limb,
        0.87,
        1,
      )
      oval([s * (0.082 + 0.01 * Math.sin(i)), 0.063, z], [0.013, 0.012, 0.014], 0xd77741)
    }
    segment([s * 0.039, 0.067, 0.054], [s * 0.049, 0.087, 0.077], 0.008, 0.005, 0xeab97b)
    oval([s * 0.049, 0.087, 0.077], [0.008, 0.008, 0.009], 0x161018, 1)
    const elbow: Point = [s * 0.128, 0.053, 0.097],
      palm: Point = [s * 0.087, 0.076, 0.143]
    segment([s * 0.06, 0.052, 0.036], elbow, 0.019, 0.015, 0xbf5127)
    segment(elbow, palm, 0.019, 0.023, 0xde7140, s * 5, 0, 1)
    oval(palm, [0.032, 0.026, 0.041], 0xe67637, 1, s * 5, 1)
    for (const side of [-1, 1]) {
      const joint: Point = [s * (0.056 + 0.012 * side), 0.083 + 0.012 * side, 0.178 + 0.013 * side]
      segment(palm, joint, 0.016, 0.009, 0xffae68, s * 5, 1, 1)
      segment(
        joint,
        [s * 0.03, 0.085 + 0.005 * side, 0.191 + 0.007 * side],
        0.009,
        0.001,
        0x492423,
        s * 5,
        1,
        1,
      )
    }
  }
  return finish()
}

function urchin() {
  const { oval, segment, finish } = animal()
  oval([0, 0.042, 0], [0.068, 0.062, 0.068], 0x35233d, 1)
  const random = randomSequence(276)
  for (let i = 0; i < 149; i++) {
    const y = i / 127 - 0.18,
      r = Math.sqrt(1 - y * y),
      a = i * 2.4
    const point = (d: number): Point => [Math.sin(a) * r * d, 0.042 + y * d, Math.cos(a) * r * d]
    segment(
      point(0.052),
      point(0.092 + 0.06 * random()),
      0.006,
      0.0005,
      i % 6 ? 0x462852 : 0x896499,
      0,
      0,
      0,
      3,
    )
  }
  return finish()
}

function anemone() {
  const { oval, segment, finish } = animal()
  const random = randomSequence(517)
  oval([0, 0.011, 0], [0.083, 0.048, 0.083], 0xa24e35, 2)
  oval([0, 0.048, 0], [0.092, 0.025, 0.092], 0xd57841, 2)
  for (let i = 0; i < 58; i++) {
    const a = i * 2.4,
      r = Math.sqrt((i + 1) / 58)
    const h = 0.069 + random() * 0.089,
      bend = random() - 0.5
    const at = (t: number): Point => {
      const d = r * (0.078 + 0.064 * t),
        angle = a + bend * t * t
      return [Math.sin(angle) * d, 0.051 + t * h * (1 - 0.68 * r * t), Math.cos(angle) * d]
    }
    segment(at(0), at(0.45), 0.009, 0.007, 0xfb8843, 0, 0, 0, 4)
    segment(at(0.45), at(0.82), 0.007, 0.005, 0xffb984, 0, 0, 0, 4)
    segment(at(0.82), at(1), 0.005, 0.001, 0xffefd5, 0, 0, 0, 4)
  }
  return finish()
}

const cell = 12
const capacity = 9 * 10 * 6
export const crabStep = `
  float seed = dot(instanceMatrix[3].xz,vec2(1.71,2.43));
  float phase = clock*.62+seed;
  float run = sin(phase);
  float sideways = .105*(2.*smoothstep(-.48,.48,run)-1.);
`

// The soft contact footprint follows the slope and the crab's gait.
// The shadow fades into the water before the animal leaves the batch.
function contactShadows(clock: T.IUniform<number>) {
  const floor = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    uniforms: { clock },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    vertexShader: `
      uniform float clock;
      varying vec2 point;
      varying float opacity;
      void main(){
        ${crabStep}
        point = position.xz;
        vec3 local = position*instanceColor.r;
        local.x += sideways*instanceColor.g;
        local.y += .007;
        vec4 view = modelViewMatrix*instanceMatrix*vec4(local,1.);
        opacity = .66*(1.-smoothstep(2.,7.,length(view.xyz)));
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 point;
      varying float opacity;
      void main(){
        gl_FragColor = vec4(.005,.012,.018,opacity*pow(max(0.,1.-dot(point,point)),2.));
      }`,
  })
  const shadows = new T.InstancedMesh(floor, material, capacity)
  shadows.frustumCulled = false
  shadows.setColorAt(0, new T.Color())
  shadows.count = 0
  return shadows
}

const footprints = { star: 1.04, urchin: 0.159, anemone: 0.146, crab: 0.236 }

const palettes = {
  star: [0xff642d, 0xffaa48, 0xe85955, 0xff7835],
  crab: [0xffecc5, 0xd1ad91, 0xfff1dc, 0x97baa5],
  urchin: [0xc1cced, 0xffbacb, 0xa99cc3],
  anemone: [0xffe8d7, 0xffb4ea, 0xacffce],
}
export type BottomAnimal = keyof typeof palettes

// A stable patch per cell. Sample the actual floor triangles beneath the
// animal's footprint and reject sharp folds, cliffs and buried positions.
export function bottomPatch(cx: number, cz: number) {
  const random = randomSequence(Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ 41853)
  const x0 = cx * cell,
    z0 = cz * cell
  const near = rocks.filter(
    (r) => Math.abs(r.x - x0 - 6) < r.rx + 7 && Math.abs(r.z - z0 - 6) < r.rz + 7,
  )
  const reef = ledges.some((s) => Math.hypot(s.x - x0 - 6, s.z - z0 - 6) < 16)
  const animals: { kind: BottomAnimal; matrix: T.Matrix4; color: T.Color }[] = []
  const pose = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3()
  const n = reef ? 10 : near.length ? 6 : 3
  for (let i = 0; i < n; i++) {
    const u = x0 + 1 + random() * 10,
      v = z0 + 1 + random() * 10
    const kinds: BottomAnimal[] = near.length
      ? ['urchin', 'anemone', 'star', 'crab']
      : ['star', 'crab', 'star', 'anemone']
    const kind = kinds[Math.floor(random() * kinds.length)]
    const group = kind === 'crab' ? 1 : 1 + Math.floor(random() * (kind === 'star' ? 3 : 6))
    for (let j = 0; j < group; j++) {
      const x = u + 2 * random() - 1,
        z = v + 2 * random() - 1,
        y = floorAt(x, z)
      const r = kind === 'crab' ? 0.34 : kind === 'star' ? 0.23 : 0.16
      if (near.some((b) => ((x - b.x) / (b.rx + r)) ** 2 + ((z - b.z) / (b.rz + r)) ** 2 < 1))
        continue
      if (
        animals.some(
          (a) =>
            pose.position.setFromMatrixPosition(a.matrix).distanceToSquared({ x, y, z }) < 0.24,
        )
      )
        continue
      const dx = (floorAt(x + r, z) - floorAt(x - r, z)) / (2 * r),
        dz = (floorAt(x, z + r) - floorAt(x, z - r)) / (2 * r)
      if (
        dx * dx + dz * dz > 0.65 ||
        Math.abs(floorAt(x + r, z) + floorAt(x - r, z) - 2 * y) > 0.035 ||
        Math.abs(floorAt(x, z + r) + floorAt(x, z - r) - 2 * y) > 0.035
      )
        continue
      normal.set(-dx, 1, -dz).normalize()
      pose.position.set(x, y, z)
      pose.quaternion.setFromUnitVectors(up, normal)
      pose.rotateY(random() * Math.PI * 2)
      pose.scale.setScalar(kind === 'star' ? 0.137 + 0.124 * random() : 0.72 + 0.53 * random())
      pose.updateMatrix()
      const palette = palettes[kind]
      animals.push({
        kind,
        matrix: pose.matrix.clone(),
        color: new T.Color(palette[Math.floor(random() * palette.length)]),
      })
    }
  }
  // A whale fall concentrates scavengers. Keep them in the same
  // instanced, animated batches as the animals on the surrounding sand.
  const fall = wrecks.find((s) => s.id === 'whale')!
  if (Math.hypot(x0 + 6 - fall.x, z0 + 6 - fall.z) < 16)
    for (let i = 0; i < 14; i++) {
      const x = (i % 2 ? 1 : -1) * (0.52 + 0.81 * Math.abs(Math.sin(i * 4.56))),
        z = i * 0.68 - 4.21
      const u = fall.x + x * Math.cos(fall.yaw) + z * Math.sin(fall.yaw),
        v = fall.z - x * Math.sin(fall.yaw) + z * Math.cos(fall.yaw)
      if (Math.floor(u / cell) !== cx || Math.floor(v / cell) !== cz) continue
      pose.position.set(u, floorAt(u, v), v)
      pose.rotation.set(0, fall.yaw + Math.atan2(-x, -z * 0.26), 0)
      pose.scale.setScalar(0.67 + 0.46 * (1 + Math.cos(i * 3.7)))
      pose.updateMatrix()
      animals.push({
        kind: 'crab',
        matrix: pose.matrix.clone(),
        color: new T.Color(i % 3 ? 0xffd6b5 : 0xe2a486),
      })
    }
  return animals
}

// Stream nine cells into four animal batches and a shared shadow pass. None of the
// animals need individual scene nodes or per-frame CPU animation.
export function seabedLife(
  scene: T.Group,
  material: (kind: BottomAnimal) => T.Material,
  clock: T.IUniform<number>,
) {
  const shadows = contactShadows(clock)
  scene.add(shadows)
  const footprint = new T.Color()
  const shapes = { crab: crab(), urchin: urchin(), anemone: anemone(), star: seaStar() }
  const batches = new Map<BottomAnimal, T.InstancedMesh>()
  for (const kind of Object.keys(shapes) as BottomAnimal[]) {
    const mesh = new T.InstancedMesh(shapes[kind], material(kind), capacity)
    mesh.setColorAt(0, new T.Color())
    mesh.count = 0
    mesh.frustumCulled = false
    batches.set(kind, mesh)
    scene.add(mesh)
  }
  const cells = new Map<number, ReturnType<typeof bottomPatch>>()
  const origin = new T.Vector3(Infinity, Infinity, Infinity)
  const p = new T.Vector3()
  return (eye: T.Vector3) => {
    if (origin.distanceToSquared(eye) < 1) return
    origin.copy(eye)
    const cx = Math.floor(eye.x / cell),
      cz = Math.floor(eye.z / cell)
    shadows.count = 0
    for (const mesh of batches.values()) mesh.count = 0
    const keep = new Set<number>()
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let z = cz - 1; z <= cz + 1; z++) {
        const key = x + z * 65536
        keep.add(key)
        if (!cells.has(key)) cells.set(key, bottomPatch(x, z))
        for (const { kind, matrix, color } of cells.get(key)!) {
          if (p.setFromMatrixPosition(matrix).distanceToSquared(eye) > 10 ** 2) continue
          const mesh = batches.get(kind)!
          mesh.setMatrixAt(mesh.count, matrix)
          mesh.setColorAt(mesh.count++, color)
          shadows.setMatrixAt(shadows.count, matrix)
          shadows.setColorAt(
            shadows.count++,
            footprint.setRGB(footprints[kind], Number(kind === 'crab'), 0),
          )
        }
      }
    for (const key of cells.keys()) if (!keep.has(key)) cells.delete(key)
    for (const mesh of [shadows, ...batches.values()]) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
