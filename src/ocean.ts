import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { flowAt } from './physics'
import { floorAt, randomSequence, rocks } from './terrain'

// One tile supplies smooth swell, fine sediment and the focusing pattern of
// sunlight. Splat a regular grid of light rays displaced by a sum of waves.
function waterTexture() {
  const size = 256
  const random = randomSequence(205)
  const data = new Uint8Array(size * size * 4)
  const rays = new Float32Array(size * size)
  const index = (x: number, y: number) => (y & 255) * size + (x & 255)
  const waves = Array.from({ length: 12 }, (_, i) => ({
    x: Math.round((i + 2) * Math.cos(i * 2.4)),
    y: Math.round((i + 2) * Math.sin(i * 2.4)),
    phase: random() * Math.PI * 2,
  }))
  for (let row = 0; row < size * 2; row++) {
    for (let col = 0; col < size * 2; col++) {
      const x = col / 2
      const y = row / 2
      let u = x, v = y, height = 0
      for (const wave of waves) {
        const angle = (x * wave.x + y * wave.y) * Math.PI * 2 / size + wave.phase
        const slope = Math.sin(angle) * 0.36
        u += wave.x * slope
        v += wave.y * slope
        height += Math.cos(angle)
      }
      const a = Math.floor(u), b = Math.floor(v)
      const dx = u - a, dy = v - b
      rays[index(a, b)] += (1 - dx) * (1 - dy)
      rays[index(a + 1, b)] += dx * (1 - dy)
      rays[index(a, b + 1)] += (1 - dx) * dy
      rays[index(a + 1, b + 1)] += dx * dy
      if (x % 1 === 0 && y % 1 === 0) {
        const k = index(x, y) * 4
        data[k] = T.MathUtils.clamp(127 + 26 * height, 0, 255)
        data[k + 1] = random() * 255
        data[k + 3] = 255
      }
    }
  }
  for (let i = 0; i < rays.length; i++) data[4 * i + 2] = Math.min(255, rays[i] * 14)
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

// The surface casts a moving pattern through the water column. Sample several
// layers along the view ray, projected back to the same sunlit wave field.
const water = /* glsl */ `
  uniform sampler2D swell;
  uniform float clock;
  uniform vec3 hull;
  const vec3 sun = vec3(-0.48, 0.77, -0.42);
  vec2 projectSun(vec3 p) { return p.xz - p.y * sun.xz / sun.y; }
  vec3 scatter(vec3 ray, float distanceToEye) {
    float up = smoothstep(-0.48, 0.58, ray.y - 0.025 * (-cameraPosition.y - 6.));
    vec3 haze = mix(vec3(0.002, 0.034, 0.068), vec3(0.016, 0.42, 0.53), up * up);
    float glow = pow(max(0., dot(ray, sun)), 5.);
    haze += vec3(0.10, 0.40, 0.34) * glow;
    vec2 uv = projectSun(cameraPosition) + vec2(clock * .038, 0.);
    vec2 path = projectSun(ray);
    float beams = 0.;
    for (int i = 1; i <= 5; i++) {
      float d = float(i) * 2.45;
      vec2 q = uv + d * path;
      float density = texture2D(swell, q * .042).r;
      density += .25 * texture2D(swell, q * .15 + clock * .008).r;
      beams += smoothstep(.52, 1.20, density) * smoothstep(d - 2.5, d + 2.5, distanceToEye);
    }
    return haze * (.89 + beams * .095) + vec3(.012, .033, .034) * beams * (.16 + up);
  }
`

function waterSurface(scene: T.Scene, uniforms: WaterUniforms) {
  // A camera-centred dome lets the ripples meet the distant haze without a
  // hard horizon, even on an ascent just below the air/water interface.
  const dome = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
    uniforms, side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader: water + `
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        vec3 color = scatter(ray, 32.);
        if (ray.y > .001) {
          float d = -cameraPosition.y / ray.y;
          vec2 coord = cameraPosition.xz + d * ray.xz;
          vec2 uv = coord * vec2(.09,.13);
          float a = texture2D(swell, uv + clock * .017).r;
          vec2 ripples = texture2D(swell, uv.yx * 1.45 - clock * .014 + .10 * a).rb;
          float slope = a * .43 + ripples.x * .62 + ripples.y * .39;
          float light = pow(max(0., dot(sun, ray)), 8.);
          vec3 surface = vec3(.055,.50,.55) * (.26 + 1.35 * slope);
          surface += vec3(.68,.93,.86) * (.15 + light * 1.7) * smoothstep(.57,.96,slope);
          color = mix(color, surface, exp(-max(d,0.) * .056));
        }
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }))
  dome.frustumCulled = false
  dome.renderOrder = 2
  scene.add(dome)
}

export type WaterUniforms = {
  swell: { value: T.Texture }
  clock: { value: number }
  drift: { value: T.Vector3 }
  hull: { value: T.Vector3 }
}

function wetMaterial(uniforms: WaterUniforms, kind: 'sand' | 'rock' | 'kelp' | 'fish' | 'star') {
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: kind === 'kelp' || kind === 'fish' ? T.DoubleSide : T.FrontSide,
  })
  material.customProgramCacheKey = () => kind
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `
      uniform float clock;
      uniform vec3 drift;
      varying vec3 world;
      varying vec2 blade;
    ` + shader.vertexShader.replace('#include <project_vertex>', `
      ${kind === 'kelp' ? `
        float phase = position.x * .7 + position.z * .46 + clock * .83;
        transformed.xz += uv.y * (vec2(.115 * sin(phase), .075 * cos(phase * 1.4)) + drift.xz * .49);
        blade = uv;
      ` : ''}
      ${kind === 'fish' ? `
        float beat = clock * 11. + float(gl_InstanceID) + position.x * 5.;
        transformed.z += .11 * smoothstep(.0, .5, -position.x) * sin(beat);
      ` : ''}
      #include <project_vertex>
      world = (vec4(mvPosition.xyz, 1.) * viewMatrix).xyz + cameraPosition;
    `)
    shader.fragmentShader = water + '\nvarying vec3 world; varying vec2 blade;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 coord = world.xz + world.y * vec2(.78,.42);
        vec2 uvWave = projectSun(world) * .124;
        float broad = texture2D(swell, coord * .063).r;
        float caustic = texture2D(swell, uvWave + clock * vec2(.015, .005)).b;
        caustic *= texture2D(swell, uvWave.yx * 1.18 - clock * .013).b + .54;
        diffuseColor.rgb *= (.68 + caustic * 2.35) * (.78 + .41 * broad);
        ${kind === 'sand' ? `
          float grain = texture2D(swell, world.xz * .65).g;
          float eddy = texture2D(swell, world.xz * .109).r;
          float ridges = sin(28. * world.z + 11. * world.x + 11. * broad + 2.5 * eddy);
          diffuseColor.rgb *= .61 + .53 * grain + eddy * .19 + .14 * smoothstep(.16,.72,broad) * ridges;
        ` : ''}
        ${kind === 'rock' ? `
          // Two intersecting grain directions keep vertical walls from streaking.
          vec2 crossGrain = world.xy - world.z * vec2(.42,.62);
          float veins = texture2D(swell, crossGrain * vec2(.27, .61)).r;
          float grit = texture2D(swell, coord * 1.37).r;
          float grain = texture2D(swell, crossGrain * .32).g;
          float lichen = smoothstep(.52,.79, veins * .57 + grit * .28 + broad * .28);
          diffuseColor.rgb *= vec3(.83,.87,.91) + vec3(.69,.26,-.18) * lichen;
          diffuseColor.rgb *= .11 + .57 * smoothstep(.25,.71,veins) + .74 * grit + .55 * grain;
        ` : ''}
        ${kind === 'kelp' ? `
          float midrib = 1. - smoothstep(.015,.085,abs(blade.x));
          float ribs = sin(blade.y * 145. - abs(blade.x) * 4.);
          float spots = texture2D(swell, blade * vec2(.19, .68)).r;
          diffuseColor.rgb *= .57 + .88 * spots + .60 * midrib + .10 * ribs;
          diffuseColor.rgb += vec3(.045,.034,.006) * midrib;
        ` : ''}
      `)
      .replace('#include <opaque_fragment>', `
        // A soft projected hull shadow helps judge the last few centimetres
        // of a landing. It disperses as the vehicle leaves the bottom.
        float gap = max(0., hull.y - world.y);
        vec2 offset = projectSun(world - hull) / (.19 + .18 * gap);
        outgoingLight *= 1. - .62 * exp(-dot(offset, offset) - 1.6 * gap);
        float dist = length(world - cameraPosition);
        vec3 transmittance = exp(-dist * vec3(.195,.100,.088));
        outgoingLight = outgoingLight * transmittance + (1. - transmittance) * scatter(normalize(world - cameraPosition), dist);
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>', '')
  }
  return material
}

function reef(scene: T.Scene, uniforms: WaterUniforms) {
  const random = randomSequence(191)
  const floor = new T.PlaneGeometry(120, 120, 208, 208).rotateX(-Math.PI / 2)
  const p = floor.getAttribute('position')
  const color = new T.Color(0xbcae8e)
  const sand = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3)
  // Bake broad contact shadows once. The finer moving light is applied in the shader.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    p.setY(i, floorAt(x, z))
    let shade = 1
    for (const r of rocks) {
      const dx = (x - r.x - r.ry * .26) / r.rx
      const dz = (z - r.z - r.ry * .25) / r.rz
      const d = dx * dx + dz * dz
      if (d < 3.8) shade = Math.min(shade, .18 + .82 * T.MathUtils.smoothstep(d, .5, 3.8))
    }
    sand.setXYZ(i, color.r * shade, color.g * shade, color.b * shade)
  }
  floor.setAttribute('color', sand)
  floor.computeVertexNormals()
  scene.add(new T.Mesh(floor, wetMaterial(uniforms, 'sand')))

  const material = wetMaterial(uniforms, 'rock')
  const matrix = new T.Matrix4()
  // Weather the same ellipsoids that the contact solver uses. Shared positions
  // on adjacent facets receive identical displacement to keep each rock closed.
  const shape = new T.IcosahedronGeometry(1, 6)
  shape.deleteAttribute('normal')
  shape.deleteAttribute('uv')
  const boulder = mergeVertices(shape)
  const vertices = boulder.getAttribute('position')
  const tint = new T.Float32BufferAttribute(new Float32Array(vertices.count * 3), 3)
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i)
    const k = 1 + .069 * Math.sin(x * 7 + y * 2) * Math.sin(z * 8 - y * 4)
      + .041 * Math.cos(y * 17 + x * 5 + z * 3) + .028 * Math.sin(z * 19 + x * 14)
    vertices.setXYZ(i, x * k, y * k, z * k)
    const algae = T.MathUtils.smoothstep(y + (k - 1) * 2, .1, .93)
    color.set(0x4f4c49).lerp(new T.Color(0x7c8047), algae)
    tint.setXYZ(i, color.r, color.g, color.b)
  }
  boulder.setAttribute('color', tint)
  boulder.computeVertexNormals()
  const crags = new T.InstancedMesh(boulder, material, rocks.length)
  rocks.forEach((r, i) => {
    crags.setMatrixAt(i, matrix.makeScale(r.rx, r.ry, r.rz).setPosition(r.x, r.y, r.z))
  })
  scene.add(crags)
  seaStars(scene, uniforms, boulder)

  const pebble = new T.IcosahedronGeometry(1, 0)
  const base = new T.Float32BufferAttribute(new Float32Array(pebble.getAttribute('position').count * 3).fill(1), 3)
  pebble.setAttribute('color', base)
  const gravel = new T.InstancedMesh(pebble, material, 3400)
  for (let i = 0; i < gravel.count; i++) {
    const x = (random() - .5) * 52, z = (random() - .5) * 52
    const size = .018 + Math.pow(random(), 6) * .28
    matrix.makeScale(size, size * (.29 + random() * .5), size * (.66 + random() * .67))
    gravel.setMatrixAt(i, matrix.setPosition(x, floorAt(x, z), z))
    gravel.setColorAt(i, color.set(0x534e42).multiplyScalar(.55 + 2 * random()))
  }
  scene.add(gravel)
}

// Align the arms of orange sea stars with the actual rock faces. Only the
// prototype needs ray casting because all the reefs instance the same mesh.
function seaStars(scene: T.Scene, uniforms: WaterUniforms, boulder: T.BufferGeometry) {
  const vertices = [0, .24, 0], shades = [1, .84, .72], indices: number[] = []
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * .4
    const x = Math.cos(angle), z = Math.sin(angle)
    const k = vertices.length / 3
    for (const [r, h, w] of [[.2, .025, -.145], [.57, .06, -.092], [.54, .16, 0],
      [.96, 0, .028], [.57, .06, .094], [.2, .025, .145]]) {
      vertices.push(r * x - w * z, h, r * z + w * x)
      shades.push(.72 + h, .56 + h, .58 + h)
    }
    indices.push(0,k+2,k, k,k+2,k+1, k+1,k+2,k+3, k+3,k+2,k+4, k+4,k+2,k+5, k+5,k+2,0)
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  const random = randomSequence(701)
  const material = wetMaterial(uniforms, 'star')
  material.emissive.set(0x651e06)
  const stars = new T.InstancedMesh(shape, material, rocks.length * 3)
  const stone = new T.Mesh(boulder)
  const probe = new T.Raycaster()
  const placement = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  let count = 0
  for (const rock of rocks) {
    stone.position.set(rock.x,rock.y,rock.z)
    stone.scale.set(rock.rx,rock.ry,rock.rz)
    stone.updateMatrixWorld()
    const side = Math.sign(-rock.x)
    for (let i = 0; i < 3; i++) {
      const across = .38 + random() * .41
      const along = random() * .84 - .42
      // Place a few specimens on the near faces at the head of the channel.
      const [x, z] = rock === rocks[0] ? [[.76,.08],[.64,-.26],[.84,-.20]][i]
        : rock === rocks[1] ? [[.54,.38],[.30,.23],[.71,.24]][i] : [across, along]
      probe.ray.origin.set(rock.x + side * rock.rx * x, rock.y + rock.ry * 1.5, rock.z + rock.rz * z)
      probe.ray.direction.set(0,-1,0)
      const hit = probe.intersectObject(stone)[0]
      if (!hit?.face) continue
      const normal = hit.face.normal.clone().divide(stone.scale).normalize()
      placement.position.copy(hit.point).addScaledVector(normal, .002)
      placement.quaternion.setFromUnitVectors(up, normal)
      placement.rotateY(random() * Math.PI)
      placement.scale.setScalar(.12 + random() * .12)
      placement.updateMatrix()
      stars.setMatrixAt(count, placement.matrix)
      stars.setColorAt(count++, new T.Color(i === 0 ? 0xff5921 : 0xff993a))
    }
  }
  stars.count = count
  scene.add(stars)
}

function kelp(scene: T.Scene, uniforms: WaterUniforms) {
  const random = randomSequence(817)
  const points: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = []
  const leaf = new T.Color()
  function clump(x: number, y: number, z: number, size: number) {
    const blades = 5 + Math.floor(random() * 7)
    for (let i = 0; i < blades; i++) {
      const angle = i * 2.4 + random() * .4
      const dx = Math.cos(angle), dz = Math.sin(angle)
      const height = size * (.55 + random() * .53)
      const reach = size * (.13 + .37 * random())
      const width = Math.min(.105, size * .062) * (.43 + random() * .71)
      const segments = Math.ceil(5 + 5 * height)
      leaf.setHSL(.105 + random() * .15, .59 + random() * .27, .085 + random() * .146)
      const phase = random() * 6.28
      for (let j = 0; j <= segments; j++) {
        const t = j / segments
        const theta = angle + 2 * t + .64 * Math.sin(t * 8 + phase)
        const curl = Math.sin(t * 10 + phase) * t * size * .044
        const w = width * Math.pow(Math.sin(Math.PI * t), .55) * (.8 + .22 * Math.cos(t * 32 + phase))
        const offset = reach * Math.pow(t, 1.4)
        const u = x + dx * offset - dz * curl
        const v = z + dz * offset + dx * curl
        const h = height * t - .47 * reach * Math.pow(t, 5)
        const k = points.length / 3
        for (const side of [-1, 1]) {
          points.push(u - side * w * Math.sin(theta), y + h, v + side * w * Math.cos(theta))
          const shade = (.24 + 1.14 * t) * (1 + side * .15)
          colors.push(leaf.r * shade, leaf.g * shade, leaf.b * shade)
          uv.push(side, h)
        }
        if (j > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
      }
    }
  }

  for (const r of rocks) {
    for (let i = 0; i < 6; i++) {
      const a = random() * 6.28
      const radius = .25 + random() * .69
      const x = r.x + r.rx * Math.cos(a) * radius
      const z = r.z + r.rz * Math.sin(a) * radius
      const y = r.y + r.ry * (Math.sqrt(1 - radius * radius) - .08)
      const height = Math.min(-y - .6, .55 + random() ** 2 * 2.5)
      if (height > .2) clump(x, y, z, height)
    }
  }
  for (let i = 0; i < 480; i++) {
    const x = (random() - .5) * 54, z = (random() - .5) * 54
    if (Math.abs(x) < 1.7 && z > -12 && z < 2) continue
    clump(x, floorAt(x, z) - .04, z, .17 + random() ** 3 * 1.3)
  }
  for (const [x, z, height] of [[-2.55,-3,3.4],[3.1,-3.4,2.7],[2.3,-5,2.9],[-2.98,-6.1,4.8]]) {
    clump(x, floorAt(x, z) - .08, z, height)
  }
  const fronds = new T.BufferGeometry()
  fronds.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  fronds.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  fronds.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  fronds.setIndex(indices)
  fronds.computeVertexNormals()
  scene.add(new T.Mesh(fronds, wetMaterial(uniforms, 'kelp')))
}

// A shoal turns around each reef. The tail narrows before the fork and beats
// independently of the much slower changes in swimming direction.
function shoals(scene: T.Scene, uniforms: WaterUniforms) {
  const random = randomSequence(1740)
  const body = new T.BufferGeometry()
  const outline = [[.5,0,0],[.36,.087,.058],[.16,.122,.072],[-.14,.091,.035],
    [-.34,.026,.014],[-.5,.106,.005]]
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  for (let i = 0; i < outline.length; i++) {
    const [x, h, w] = outline[i]
    for (let j = 0; j < 8; j++) {
      const angle = j * Math.PI / 4
      const y = Math.cos(angle)
      vertices.push(x + (i === 5 ? .10 * (1 - Math.abs(y)) : 0), y * h, Math.sin(angle) * w)
      const shade = y > .3 || i === 5 ? .062 : .56
      colors.push(.68 * shade, .88 * shade, shade)
      if (i > 0) {
        const a = i * 8 + j, b = i * 8 + (j + 1) % 8
        indices.push(a - 8, a, b, a - 8, b, b - 8)
      }
    }
  }
  body.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  body.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  body.setIndex(indices)
  body.computeVertexNormals()
  const fish = new T.InstancedMesh(body, wetMaterial(uniforms, 'fish'), 88)
  fish.frustumCulled = false
  const matrix = new T.Matrix4(), size = new T.Vector3()
  const school = Array.from({ length: fish.count }, (_, i) => ({
    phase: Math.floor(i / 22) * 1.57 + (random() - .5) * .76,
    y: -5 + (random() - .5) * 1.46,
    radius: 6.6 + random() * 3.5,
    length: .17 + .19 * random(),
  }))
  scene.add(fish)
  return (time: number) => {
    school.forEach((f, i) => {
      const a = f.phase + time * .053
      const x = f.radius * Math.sin(a), z = -f.radius * Math.cos(a)
      const y = f.y + .28 * Math.sin(2 * a + i + .58 * time)
      matrix.makeRotationY(-a + .062 * Math.sin(time * 10 + i))
      fish.setMatrixAt(i, matrix.scale(size.setScalar(f.length)).setPosition(x, y, z))
    })
    fish.instanceMatrix.needsUpdate = true
  }
}

// Recycle the waterborne particles in a camera-centred volume. Advect them in
// world space so motion past the pilot's camera indicates relative water speed.
function plankton(scene: T.Scene) {
  const random = randomSequence(1008)
  const geometry = new T.BufferGeometry()
  const xyz = new T.Float32BufferAttribute(new Float32Array(2700 * 3), 3)
  for (let i = 0; i < xyz.array.length; i++) xyz.array[i] = (random() - .5) * 16
  geometry.setAttribute('position', xyz)
  const points = new T.Points(geometry, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying float alpha;
      void main() {
        vec3 offset = mod(position - cameraPosition + 8., 16.) - 8.;
        vec4 view = viewMatrix * vec4(cameraPosition + offset, 1.);
        float d = length(offset);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(4.3 / d, 1., 6.);
        alpha = .43 * (1. - smoothstep(2., 8., d)) * smoothstep(.12,.7,d);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        float r = length(gl_PointCoord - vec2(.5));
        gl_FragColor = vec4(.67,.94,1.,alpha * (1. - smoothstep(.0,.5,r)));
      }`,
  }))
  points.frustumCulled = false
  scene.add(points)
  return xyz
}

export function createOcean(scene: T.Scene, hull: T.Vector3) {
  scene.background = new T.Color(0x12627b)
  scene.fog = new T.FogExp2(0x12627b, .076)
  const sun = new T.DirectionalLight(0xbcf9ff, 2.15)
  sun.position.set(-.48,.77,-.42)
  scene.add(sun, new T.HemisphereLight(0xadf0ff, 0x45758a, 1.75))
  const uniforms = {
    hull: { value: hull },
    swell: { value: waterTexture() },
    clock: { value: 0 },
    drift: { value: new T.Vector3() },
  }
  waterSurface(scene, uniforms)
  reef(scene, uniforms)
  kelp(scene, uniforms)
  const swim = shoals(scene, uniforms)
  const motes = plankton(scene)
  function update(time: number, camera: T.PerspectiveCamera, speed: number) {
    const dt = Math.max(0, Math.min(.25, time - uniforms.clock.value))
    uniforms.clock.value = time
    swim(time)
    const eye = camera.position
    const flow = flowAt(eye.x, eye.y, eye.z, time, speed, uniforms.drift.value)
    if (dt > 0) {
      for (let i = 0; i < motes.count; i++) {
        motes.array[3 * i] += flow.x * dt
        motes.array[3 * i + 1] += (flow.y - .014) * dt
        motes.array[3 * i + 2] += flow.z * dt
      }
      motes.needsUpdate = true
    }
  }
  return { uniforms, update }
}
