import * as T from 'three'
import type { WaterUniforms } from './ocean'
import { randomSequence } from './terrain.ts'
import { balances, denoise } from './video.ts'
import type { Profile } from './profile.ts'
import { surfaceAt, waveScale, waveShader } from './waves.ts'

export class WetLens {
  private last = 0
  private emerged = -Infinity
  private submerged = -Infinity
  inAir = false
  runoff = 0
  bubbles = 0
  age = 0
  seed = 0

  update(time: number, clearance: number) {
    if (time < this.last) {
      this.emerged = this.submerged = -Infinity
      this.inAir = false
    }
    this.last = time
    if (!this.inAir && clearance > 0.002) {
      this.inAir = true
      this.emerged = time
      this.seed = time % 93
    } else if (this.inAir && clearance < -0.002) {
      this.inAir = false
      this.submerged = time
    }
    this.age = time - (this.inAir ? this.emerged : this.submerged)
    this.runoff = this.inAir ? 1 - T.MathUtils.smoothstep(this.age, 1.4, 6) : 0
    this.bubbles = this.inAir ? 0 : 1 - T.MathUtils.smoothstep(this.age, 0.04, 0.65)
    return Math.abs(clearance) < 0.045 || this.runoff > 0 || this.bubbles > 0
  }
}

function fracture() {
  const random = randomSequence(1612)
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 900
  const ctx = canvas.getContext('2d')!
  ctx.lineJoin = 'round'
  function split(x: number, y: number, angle: number, length: number, width: number) {
    const path = new Path2D()
    path.moveTo(x, y)
    while (length > 0) {
      const step = Math.min(length, 5 + random() * (width > 1 ? 44 : 22))
      angle += (random() - 0.5) * 0.48
      x += Math.cos(angle) * step
      y += Math.sin(angle) * step
      path.lineTo(x, y)
      length -= step
      if (width > 0.7 && random() < 0.21) {
        const turn = (0.27 + 0.58 * random()) * (random() < 0.5 ? 1 : -1)
        split(x, y, angle + turn, length * (0.13 + 0.34 * random()), width * 0.55)
      }
    }
    ctx.strokeStyle = 'rgba(210,241,255,.66)'
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  for (let i = 0; i < 13; i++)
    split(
      985,
      205,
      ((i + random() * 0.82) * Math.PI * 2) / 13,
      170 + random() * 780,
      1.05 + random(),
    )
  for (let i = 0; i < 38; i++) split(985, 205, random() * Math.PI * 2, 8 + random() ** 3 * 131, 0.8)
  return new T.CanvasTexture(canvas)
}

function bloomPass(source: T.Texture, filter: string) {
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { source: { value: source } },
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 coord;
        void main() {
          coord = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        uniform sampler2D source;
        void main() {
          vec2 d = 1. / vec2(textureSize(source, 0));
          ${filter}
          gl_FragColor = vec4(light, 1.);
        }`,
    }),
  )
  return { mesh, target }
}

export function createLens(renderer: T.WebGLRenderer, water: Pick<WaterUniforms, 'swell' | 'hdr'>) {
  const wet = new WetLens()
  const supported =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const gl = renderer.getContext()
  const multisample =
    supported &&
    gl instanceof WebGL2RenderingContext &&
    gl.getContextAttributes()?.antialias &&
    gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES).includes(2)
  const linear = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: multisample ? 2 : 0,
    resolveDepthBuffer: false,
  })
  const standard = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const bright = bloomPass(
    linear.texture,
    `
    vec3 light = vec3(0.);
    for (int i = -1; i <= 1; i += 2) {
      for (int j = -1; j <= 1; j += 2) {
        vec3 c = texture2D(source, coord + vec2(i,j)*d).rgb;
        float peak = max(c.r,max(c.g,c.b));
        light += .25*c*smoothstep(.22,.85,peak);
      }
    }
  `,
  )
  const glow = bloomPass(
    bright.target.texture,
    `
    vec3 light = vec3(0.);
    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        float weight = (i == 0 ? .4 : .3) * (j == 0 ? .4 : .3);
        light += weight*texture2D(source, coord + vec2(i,j)*d*1.45).rgb;
      }
    }
  `,
  )
  const screen = new T.Scene()
  const quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const dimensions = new T.Vector2()
  const uniforms = {
    flood: { value: 0 },
    cracks: { value: null as T.CanvasTexture | null },
    waveScale,
    balance: { value: new T.Vector3() },
    grade: { value: new T.Vector4() },
    flip: { value: new T.Vector2() },
    sharpen: { value: 0 },
    wet: { value: false },
    hdr: water.hdr,
    image: { value: linear.texture },
    bloom: { value: glow.target.texture },
    swell: water.swell,
    port: { value: new T.Matrix4() },
    gravity: { value: new T.Vector2() },
    aspect: { value: 1 },
    clock: { value: 0 },
    age: { value: 0 },
    seed: { value: 0 },
    runoff: { value: 0 },
    bubbles: { value: 0 },
  }
  screen.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader:
          waveShader +
          `
      uniform mat4 port;
      uniform vec2 flip;
      uniform float clock;
      varying vec2 coord;
      varying float height;
      void main() {
        coord = uv;
        vec4 p = port * vec4(position.xy*flip, -1., 1.);
        vec3 world = p.xyz / p.w;
        height = world.y - waves(world.xz, clock).x;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
        fragmentShader: `
      uniform sampler2D image, swell, cracks, bloom;
      uniform float aspect, clock, age, runoff, bubbles, seed;
      uniform vec2 gravity, flip;
      uniform vec4 grade;
      uniform vec3 balance;
      uniform float sharpen, flood;
      uniform bool wet, hdr;
      varying vec2 coord;
      varying float height;

      vec3 hash(vec2 p) {
        vec3 h = fract(p.xyx * vec3(.1031,.1030,.0973));
        h += dot(h,h.yzx+33.33);
        return fract((h.xxy+h.yzz)*h.zyx);
      }
      vec4 beads(vec2 p, float scale, float motion) {
        vec2 cell = p * scale + floor(seed * 12.) * vec2(1.,-1.);
        vec3 shape = hash(floor(cell));
        vec2 q = fract(cell) - .5 - .61*(shape.xy-.5);
        float radius = .025 + .145*pow(shape.z, 3.);
        q.y /= 1. + motion * radius * 2.4;
        q.x += q.y * .11 * sin(shape.x*62.+age*2.);
        vec2 local = q / radius;
        float r = length(local);
        float mask = 1. - smoothstep(.69,1.15,r);
        float glint = exp(-28.*dot(local-vec2(-.29,.46),local-vec2(-.29,.46)));
        float rim = exp(-48.*(r-.81)*(r-.81));
        return vec4(local * mask * (radius + .055), mask * glint, rim);
      }
      vec3 flooded(vec2 uv) {
        vec2 p = (uv-.5)*vec2(aspect,1.);
        vec2 d = p - vec2(.428,.272);
        float crack = texture2D(cracks,uv).a * smoothstep(.0,.065,flood);
        float sector = floor(atan(d.y,d.x)*1.91);
        float facet = hash(vec2(sector,3.)).x-.5;
        vec2 down = length(gravity)>.15 ? normalize(gravity) : vec2(0.,-1.);
        vec2 ripple = texture2D(swell,p*.54+down*flood*.32).rg-.5;
        float line = dot(p,down)+1.5*flood-.72+.048*ripple.x+.014*sin(p.x*31.+flood*27.);
        float water = smoothstep(-.009,.01,line);
        float rim = exp(-abs(line)*164.);
        vec4 air = beads(p+down*flood*.35,9.,.12);
        vec2 shift = .014*normalize(d+vec2(.0001))*facet+water*(.08*ripple+.16*air.xy)+rim*.04*down;
        vec3 c = texture2D(image,clamp(uv+shift,.001,.999)).rgb;
        c = mix(c, c*vec3(.24,.6,.68)+vec3(.007,.032,.04),water);
        return c + vec3(.52,.83,.94)*(.67*crack+.14*rim+water*(air.z*.53+.09*air.w));
      }
      vec3 lens(vec2 coord) {
        if (flood>0.) return flooded(coord);
        if (!wet) return texture2D(image,coord).rgb;
        vec2 stretch = vec2(aspect,1.);
        vec2 p = (coord-.5)*stretch;
        vec2 down = gravity / max(length(gravity), .01);
        vec2 flow = p - gravity * min(1.,age) * (.16 + .25*min(1.,age));
        vec2 film = vec2(texture2D(swell, flow*vec2(.67,.26)+clock*.009).r,
                         texture2D(swell, flow.yx*.42-clock*.013).r) - .5;
        float capillary = texture2D(swell,p*vec2(1.87,.97)+clock*.065).r - .5;
        float line = height + .00072*film.x + .00026*capillary;
        float edge = exp(-abs(line)*1550.);
        float air = smoothstep(-.0003,.0015,line);
        float sheet = exp(-age*4.8) * runoff;
        float lane = dot(p,vec2(-down.y,down.x));
        float speed = .108 + .066*sin(lane*16.+seed*3.);
        vec2 origin = p - gravity*speed*age*age;
        vec4 large = beads(origin,5.8,1.);
        large *= 1. - smoothstep(.47,.53,max(abs(origin.y),abs(origin.x)/aspect));
        vec4 small = beads(p+vec2(.31,.2), 16., .1);
        vec4 drops = (large + small*vec4(.52,.52,.68,.74)) * air * max(runoff, edge);
        vec4 foam = beads(p+gravity*(age*.65+.1), 11., .1) * bubbles * (1.-air);
        vec2 shift = film * (sheet*air*.058 + edge*.052) - drops.xy*.68 + foam.xy*.19;
        shift += down * (.026*edge*tanh(line*3800.) + .018*sheet*air);
        vec2 uv = clamp(coord + shift/stretch, .001,.999);
        vec3 color = texture2D(image, uv).rgb;
        float blur = .005*edge + .002*sheet*air + .003*(drops.w+foam.w);
        vec2 offset = vec2(blur/aspect,blur);
        color = color*.46 + .18*(texture2D(image,uv+offset).rgb +
                texture2D(image,uv-offset).rgb + texture2D(image,uv+vec2(offset.x,-offset.y)).rgb);
        color *= 1.-.35*drops.w-.29*foam.w-.52*edge;
        float sheen = exp(-abs(line-.00064)*5200.);
        color += vec3(.72,.92,1.) * (.54*drops.z + .64*foam.z + .18*foam.w + .26*sheen);
        return color;
      }
      void main() {
        vec2 uv = .5 + (coord-.5)*flip;
        vec3 color = lens(uv);
        if (sharpen != 0.) {
          vec2 d = 1./vec2(textureSize(image,0));
          vec3 mean = .25*(texture2D(image,uv+d).rgb + texture2D(image,uv-d).rgb
            + texture2D(image,uv+vec2(d.x,-d.y)).rgb + texture2D(image,uv-vec2(d.x,-d.y)).rgb);
          color += sharpen * (color-mean);
        }
        if (hdr) {
          vec2 radius = .58/vec2(textureSize(bloom,0));
          vec3 halo = .25*(texture2D(bloom,uv+radius).rgb + texture2D(bloom,uv-radius).rgb
            + texture2D(bloom,uv+vec2(radius.x,-radius.y)).rgb + texture2D(bloom,uv-vec2(radius.x,-radius.y)).rgb);
          color += .26 * halo / (1. + 2.8*max(halo.r,max(halo.g,halo.b)));
          color = max(vec3(0.), color * balance * grade.w);
          float luminance = dot(color, vec3(.2126,.7152,.0722));
          color *= .66 + .79*luminance/(.11+luminance);
          float peak = max(color.r, max(color.g,color.b));
          float excess = max(0., peak-.55);
          color *= 1. - excess*excess / max(.001,peak*(.45+excess));
          color = mix(color,vec3(1.),.46*excess/(1.6+excess));
        } else {
          color *= balance * grade.w;
        }
        color = mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,grade.z);
        color = (color-.18)*grade.y + .18 + grade.x;
        gl_FragColor = vec4(max(color,vec3(0.)), 1.);
        #include <colorspace_fragment>
      }`,
      }),
    ),
  )

  async function prepare(scene: T.Scene, camera: T.Camera) {
    const display = renderer.compileAsync(scene, camera)
    const lens = renderer.compileAsync(screen, quadCamera)
    renderer.setRenderTarget(supported ? linear : standard)
    const submerged = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    const passes = supported
      ? [bright, glow].map(({ mesh }) => renderer.compileAsync(mesh, quadCamera))
      : []
    await Promise.all([display, lens, submerged, ...passes])
  }

  function render(
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    glass: T.Vector3,
    time: number,
    onboard: boolean,
    config: Profile['camera'],
    flood = 0,
  ) {
    const gap = glass.y - surfaceAt(glass.x, glass.z, time)
    const active = wet.update(time, gap)
    const { brightness, contrast, saturation, sharpness, exposureValue, rotation, hflip, vflip } =
      config
    const x = hflip !== (rotation === 180) ? -1 : 1
    const y = vflip !== (rotation === 180) ? -1 : 1
    const adjusted =
      config.awb !== 'auto' ||
      config.denoise !== 'off' ||
      x < 0 ||
      y < 0 ||
      brightness ||
      contrast !== 1 ||
      saturation !== 1 ||
      sharpness !== 1 ||
      exposureValue
    const hdr = water.hdr.value
    const feed = hdr ? linear : standard
    if (!hdr && (!onboard || (!active && !adjusted && !flood))) {
      renderer.render(scene, camera)
      return
    }
    if (flood) uniforms.cracks.value ??= fracture()
    uniforms.flood.value = flood
    uniforms.image.value = feed.texture
    uniforms.wet.value = onboard && active
    if (onboard) {
      uniforms.grade.value.set(brightness, contrast, saturation, 2 ** exposureValue)
      uniforms.balance.value.fromArray(balances[config.awb])
      uniforms.sharpen.value = sharpness - 1 - denoise[config.denoise]
      uniforms.flip.value.set(x, y)
    } else {
      uniforms.grade.value.set(0, 1, 1, 1)
      uniforms.balance.value.setScalar(1)
      uniforms.sharpen.value = 0
      uniforms.flip.value.setScalar(1)
    }
    renderer.getDrawingBufferSize(dimensions)
    feed.setSize(dimensions.x, dimensions.y)
    renderer.setRenderTarget(feed)
    renderer.render(scene, camera)
    if (hdr) {
      bright.target.setSize(Math.ceil(dimensions.x / 4), Math.ceil(dimensions.y / 4))
      glow.target.setSize(Math.ceil(dimensions.x / 8), Math.ceil(dimensions.y / 8))
      renderer.setRenderTarget(bright.target)
      renderer.render(bright.mesh, quadCamera)
      renderer.setRenderTarget(glow.target)
      renderer.render(glow.mesh, quadCamera)
    }
    renderer.setRenderTarget(null)
    uniforms.port.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    const m = camera.matrixWorld.elements
    uniforms.gravity.value.set(-m[1], -m[5])
    uniforms.aspect.value = camera.aspect
    uniforms.clock.value = time
    uniforms.age.value = Math.min(6, wet.age)
    uniforms.seed.value = wet.seed
    uniforms.runoff.value = wet.runoff
    uniforms.bubbles.value = wet.bubbles
    renderer.render(screen, quadCamera)
  }
  function setPerformanceMode(enabled: boolean) {
    water.hdr.value = supported && !enabled
  }
  return { render, prepare, setPerformanceMode }
}
