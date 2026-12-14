import { driftingGroups } from './driftingGroups'
import { deepWater } from './caveSurvey.ts'
import { cutShafts } from './lowerCave.ts'
import { animalMotion, animalSkin } from './encounterArt'
import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { silverSchool, sparkPassage, seaPens } from './caveLife'
import { createGrotto, flowstone } from './grotto'
import { createSurface, daylight } from './surface'
import { waveScale, waveShader } from './waves'
import { bottomPatch, crabStep, seabedLife, seaStar, type BottomAnimal } from './seabedLife'
import { reefGrowth } from './reefLife'
import { WaterColumn } from './water'
import { flowAt } from './physics'
import { speciesIds, type Species } from './wildlife'
import {
  columns,
  cover,
  floorAt,
  headland,
  ledges,
  nearWreck,
  rows,
  randomSequence,
  rockRadius,
  rocks,
  skylights,
  wrecks,
} from './terrain'

function waterTexture() {
  const size = 256
  const random = randomSequence(205)
  const data = new Uint8Array(size * size * 4)
  const rays = new Float32Array(size * size)
  const index = (x: number, y: number) => (y & 255) * size + (x & 255)
  const waves = Array.from({ length: 12 }, (_, i) => ({
    x: Math.round((i + 2) * Math.cos(i * 2.4)),
    y: Math.round((i + 2) * Math.sin(i * 2.4)),
    phase: Math.floor(random() * size * 2),
  }))
  const period = Float32Array.from({ length: size * 2 }, (_, i) => Math.sin((i * Math.PI) / size))
  for (let row = 0; row < size * 2; row++) {
    for (let col = 0; col < size * 2; col++) {
      const x = col / 2
      const y = row / 2
      let u = x,
        v = y,
        height = 0
      for (const wave of waves) {
        const phase = col * wave.x + row * wave.y + wave.phase
        const slope = period[phase & 511] * 0.36
        u += wave.x * slope
        v += wave.y * slope
        height += period[(phase + 128) & 511]
      }
      const a = Math.floor(u),
        b = Math.floor(v)
      const dx = u - a,
        dy = v - b
      rays[index(a, b)] += (1 - dx) * (1 - dy)
      rays[index(a + 1, b)] += dx * (1 - dy)
      rays[index(a, b + 1)] += (1 - dx) * dy
      rays[index(a + 1, b + 1)] += dx * dy
      if (x % 1 === 0 && y % 1 === 0) {
        const k = index(x, y) * 4
        data[k] = T.MathUtils.clamp(127 + 26 * height, 0, 255)
        data[k + 1] = random() * 255
        data[k + 3] = T.MathUtils.clamp(
          103 +
            57 * period[(col * 9 + row) & 511] +
            48 * period[(col * 24 - row) & 511] +
            42 * period[(col * 43 + row * 2) & 511] +
            27 * period[(col * 77 - row * 3) & 511],
          0,
          255,
        )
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

const water = `
  uniform sampler2D swell, overhang;
  uniform float clock;
  uniform vec3 hull;
  uniform float cave, turbidity;
  uniform vec3 extinction, displacement;
  uniform vec4 waterTint, headlight;
  uniform float whaleShade, sunlight, daylightLevel, rayStrength;
  uniform vec4 silt;
  uniform vec4 ink;
  vec3 inkCloud(vec3 color, vec3 ray, float distanceToSurface) {
    float age = ink.w;
    if (age < 0.) return color;
    float radius = .15 + 2.25*(1.-exp(-1.65*age)) + .15*age;
    vec3 offset = cameraPosition - ink.xyz;
    float along = -dot(ray, offset);
    float disc = radius*radius + along*along - dot(offset,offset);
    if (disc <= 0.) return color;
    float nearT = max(0.,along-sqrt(disc));
    float farT = min(distanceToSurface,along+sqrt(disc));
    if (farT <= nearT) return color;
    float sum = 0.;
    for (int i=0; i<3; ++i) {
      vec3 q = (offset + ray*mix(nearT,farT,(float(i)+.5)/3.))/radius;
      vec2 uv = (q.xy+q.z*vec2(.63,-.47))*.19;
      float swirl = texture2D(swell,uv+vec2(.008,-.015)*age).r;
      float billow = texture2D(swell,uv.yx*1.86+.16*swirl+.009*age).r;
      float lace = texture2D(swell,uv*4.8+.13*billow).r;
      float density = .87-1.4*dot(q,q)+1.3*(swirl-.5)+.86*(billow-.5)+.45*(lace-.5);
      sum += smoothstep(.0,.54,density)*(1.-smoothstep(.68,1.,dot(q,q)))*(.22+.57*billow+.42*swirl);
    }
    float strength = (1.-smoothstep(1.,12.,age))*smoothstep(0.,.18,age);
    float opacity = (1.-exp(-.62*sum*(farT-nearT)*strength*strength))*exp(-.036*nearT);
    return mix(color,vec3(.0006,.00065,.0016),opacity);
  }
  vec3 suspended(vec3 color,vec3 ray,float d) {
    if(silt.w <= 0.) return color;
    vec3 delta=silt.xyz-cameraPosition;
    float t=clamp(dot(delta,ray),0.,d);
    vec3 q=ray*t-delta;
    vec2 uv=(q.xy+.7*q.zy)*.43;
    float curls=texture2D(swell,uv+.048*clock).r;
    float grains=texture2D(swell,uv*3.1-.03*clock+.28*curls).r;
    float density=silt.w*(1.-smoothstep(.03,2.8,dot(q,q)))*(.66+.88*curls+.45*grains);
    float beam = headlight.w * smoothstep(.73,.99,dot(ray,headlight.xyz));
    vec3 tint=vec3(.128,.097,.052)*(.23+.65*sunlight+.35*grains)*max(daylightLevel,beam);
    return mix(color,tint,1.-exp(-density*min(1.6,d)));
  }
  const vec3 sun = vec3(-.48, .77, -.42);
  const vec3 skylight = vec3(-.385, .544, -.745);
  vec2 projectSun(vec3 p) { return p.xz - p.y * sun.xz / sun.y; }
  float shadeAt(vec3 p) {
    vec2 uv = (p.xz-vec2(${headland.x}.,${headland.z}.)) / vec2(${headland.width}.,${headland.depth}.);
    if (any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return 0.;
    return texture2D(overhang,uv).r * (1.-smoothstep(-4.,-1.,p.y));
  }
  float daylightAt(vec3 p) {
    vec2 q = p.xz + p.y * vec2(.24,.16);
    vec2 uv = (q-vec2(${headland.x}.,${headland.z}.)) / vec2(${headland.width}.,${headland.depth}.);
    return texture2D(overhang,uv).g;
  }
  float shaft(vec3 ray, float distance, vec2 hole, float radius) {
    vec2 u = ray.xz + ray.y*vec2(.24,.16);
    vec2 q = cameraPosition.xz + cameraPosition.y*vec2(.24,.16) - hole;
    if (dot(q,q) > 1600.) return 0.;
    float k = dot(u,u)+.001;
    float t = -dot(u,q)/k;
    vec2 nearest = q+u*t;
    float width = radius*(1.16+.034*max(.0,-cameraPosition.y));
    float edge = dot(nearest,nearest)/(width*width);
    float halfChord = width*sqrt(max(.0,(1.-edge)/k));
    float lo = max(0.,t-halfChord);
    float hi = min(distance,t+halfChord);
    if (hi <= lo) return 0.;
    float mid = (hi+lo)*.5;
    vec2 stria = .075*(q + u*mid)+clock*.005;
    float s = texture2D(swell,stria,2.).r + texture2D(swell,stria.yx*1.7-clock*.009,2.).r;
    float y = cameraPosition.y + mid*ray.y;
    float caustic = texture2D(swell,stria*1.71+clock*.007,1.).b;
    float direct = smoothstep(-14.,-5.,y);
    return direct*(hi-lo)*exp(.073*y-.069*mid-2.84*edge)*(.25+.27*s*s+.43*caustic);
  }
  vec3 shafts(vec3 ray, float d) {
    if (cave < .001 || rayStrength <= 0.) return vec3(0.);
    float glow = 0.;
    ${skylights.map(([x, z, r]) => `glow += shaft(ray,d,vec2(${x}.,${z}.),${r});`).join('\n')}
    return .45*rayStrength*(glow/(1.+.095*glow))*vec3(.046,.179,.193)*cave;
  }
  vec3 river(vec3 color, vec3 ray, float d) {
    if (cave < .01 || abs(cameraPosition.x-80.) > 42. || abs(cameraPosition.z+5.) > 42.) return color;
    float dy = abs(ray.y) < .0001 ? .0001 : ray.y;
    vec2 bounds = clamp((vec2(-31.7,-28.8)-cameraPosition.y)/dy,0.,min(34.,d));
    float path = abs(bounds.x-bounds.y);
    if (path < .001) return color;
    float t = .5*(bounds.x+bounds.y);
    vec3 p = cameraPosition + ray*t;
    vec2 q = p.xz-vec2(80.,-5.);
    float bank = 1.-smoothstep(72.,163.,dot(q,q));
    if (bank <= .0) return color;
    vec2 uv = p.xz*vec2(.037,.065) + vec2(.003,-.001)*clock;
    float curl = texture2D(swell,uv).r;
    float folds = texture2D(swell,uv.yx*2.9+.12*curl-clock*.006).r;
    float density = (.15+.7*curl+.36*folds)*bank;
    float sunlit = exp(-.023*dot(q-vec2(3.,2.),q-vec2(3.,2.)));
    float opacity = (1.-exp(-path*density))*exp(-.065*t)*cave;
    vec3 mist = mix(vec3(.041,.102,.121),vec3(.41,.57,.47),sunlit);
    mist *= (.43+.67*curl+.38*folds)*mix(.36,1.,smoothstep(-34.,-28.,cameraPosition.y));
    return mix(color,mist,opacity);
  }
  vec3 scatter(vec3 ray) {
    float up = smoothstep(-.54, .62, ray.y + .009 * (cameraPosition.y + 6.));
    float incidence = clamp(dot(ray, skylight), 0., 1.);
    vec3 deep = mix(vec3(.001, .014, .025), vec3(.003, .103, .159), up);
    vec3 haze = deep + vec3(.005, .30, .27) * pow(up, 4.);
    if (rayStrength > 0.) {
      vec2 shaft = ray.xz - ray.y * skylight.xz / skylight.y;
      float bearing = shaft.x * inversesqrt(dot(shaft, shaft) + .002);
      vec2 uv = vec2(bearing * .30 + dot(projectSun(cameraPosition), vec2(.018, .008)), clock * .019);
      float rays = texture2D(swell, uv, 1.7).a;
      float bloom = pow(incidence, 7.);
      float transmission = smoothstep(-.57, .54, ray.y) * (.2 + .8 * incidence);
      haze += vec3(.09, .35, .32) * bloom * rayStrength;
      haze += vec3(.012,.037,.032) * rays * rays * transmission * rayStrength;
    }
    if (waterTint.a > .0) {
      float light = .15 + dot(haze,vec3(.55,6.,2.1));
      if (turbidity > .0) {
        vec3 p = cameraPosition + ray/extinction.g - displacement;
        float wisp = texture2D(swell,(p.xz + p.y*vec2(.74,1.63))*.036,1.).r;
        light = mix(light,.24+.68*light,turbidity) * (1.+.28*turbidity*(wisp-.5));
      }
      haze = mix(haze,waterTint.rgb*light,waterTint.a);
    }
    haze *= mix(vec3(.15,.55,.47),vec3(1.),smoothstep(-54.,-6.,cameraPosition.y));
    float window = smoothstep(-.36,.64,ray.y);
    haze *= mix(vec3(.52,.74,.83), vec3(1.), window*window);
    haze *= sunlight * daylightLevel;
    float along = dot(ray,headlight.xyz);
    float beam = .27*smoothstep(.69,.99,along) + .73*smoothstep(.86,1.,along);
    vec3 backscatter = vec3(.0028,.0072,.0084)*headlight.w*beam*(1.+1.7*turbidity);
    if (cave < .001) return haze+backscatter;
    vec3 cavern = mix(vec3(.001,.005,.014), vec3(.003,.067,.104), up);
    cavern *= mix(vec3(.17,.34,.47),vec3(1.),smoothstep(-44.,-16.,cameraPosition.y));
    cavern *= daylightLevel;
    cavern+=waterTint.rgb*turbidity*.046*smoothstep(89.,92.,-cameraPosition.y);
    return backscatter + mix(haze, cavern*sunlight, cave*(1.-.72*daylightAt(cameraPosition)*smoothstep(-34.,-17.,cameraPosition.y)));
  }
`

function waterSurface(scene: T.Scene, uniforms: WaterUniforms) {
  const surface = createSurface(scene, uniforms)
  const portDepth = { value: 0 }
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 24, 16),
    new T.ShaderMaterial({
      uniforms: { ...surface.uniforms, portDepth },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        waveShader +
        `
      uniform float clock;
      uniform float portDepth;
      varying vec3 direction;
      varying float portHeight;
      void main() {
        direction = position;
        vec3 wave = waves(cameraPosition.xz, clock);
        float forward = -(mat3(viewMatrix) * position).z;
        portHeight = forward * (cameraPosition.y - wave.x)
                   + portDepth * (position.y - dot(position.xz, wave.yz));
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
      fragmentShader:
        water +
        daylight +
        `
      varying float portHeight;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        vec3 color = scatter(ray);
        if (portHeight > 0. && ray.y > -.013) {
          color = mix(color, atmosphere(ray), smoothstep(-.013,0.,ray.y));
        } else if (ray.y > .001 && cameraPosition.y < -1.25) {
          float d = -cameraPosition.y / ray.y;
          vec2 coord = cameraPosition.xz + d * ray.xz;
          vec2 uv = coord * vec2(.071,.12);
          float a = texture2D(swell, uv + clock * vec2(.01,.016)).r;
          vec2 ripples = texture2D(swell, uv.yx * 1.72 - clock * .014 + .11 * a).rb;
          float chop = texture2D(swell, uv * 4.6 + .135 * ripples + clock * .024).r;
          float slope = a * .36 + ripples.x * .53 + chop * .28 + ripples.y * .28;
          float facing = clamp(dot(skylight, ray), .0, 1.);
          float skylightWindow = smoothstep(.48, .85, ray.y + .52 * (slope - .61));
          float glint = smoothstep(.68, .96, slope);
          vec3 surface = mix(vec3(.001,.051,.106), vec3(.018,.46,.55), slope);
          surface += vec3(.31,.55,.58) * skylightWindow * (.16 + slope * .82);
          surface += vec3(.82,1.,.92) * pow(facing, 31.) * (.04 + glint * 3.4 + ripples.y*.65);
          surface = mix(surface,waterTint.rgb*(.26+2.4*slope),waterTint.a*.77);
          color = mix(color, surface*sunlight, daylightLevel * (1.-smoothstep(-2.6,-1.25,cameraPosition.y)) * exp(-max(d,0.) * (.076+.17*turbidity)));
        }
        color=river(color*(1.-.44*whaleShade) + sunlight*shafts(ray,38.),ray,38.);
        gl_FragColor = vec4(suspended(inkCloud(color,ray,38.),ray,38.), 1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 2
  scene.add(dome)
  return (camera: T.PerspectiveCamera) => {
    surface.mesh.visible = camera.position.y > -2.6
    portDepth.value = camera.near
  }
}

export type WaterUniforms = {
  hdr: { value: boolean }
  waveScale: { value: number }
  sunlight: { value: number }
  daylightLevel: { value: number }
  rayStrength: { value: number }
  headlight: { value: T.Vector4 }
  warmth: { value: number }
  silt: { value: T.Vector4 }
  whaleShade: { value: number }
  ink: { value: T.Vector4 }
  waterTint: { value: T.Vector4 }
  extinction: { value: T.Vector3 }
  turbidity: { value: number }
  displacement: { value: T.Vector3 }
  swell: { value: T.Texture }
  overhang: { value: T.Texture }
  clock: { value: number }
  drift: { value: T.Vector3 }
  hull: { value: T.Vector3 }
  cave: { value: number }
  stone: { value: T.Texture }
  grains: { value: T.Texture }
}

export function wetMaterial(
  uniforms: WaterUniforms,
  kind:
    | 'survey'
    | 'gypsum'
    | 'turf'
    | 'coral'
    | 'mineral'
    | 'airframe'
    | 'wreck'
    | 'sand'
    | 'rock'
    | 'kelp'
    | 'fish'
    | BottomAnimal
    | 'fan'
    | 'sprat'
    | Species,
) {
  const stoneSurface = kind === 'rock' || kind === 'mineral'
  const exposed = kind === 'mineral' || kind === 'airframe'
  const animal = speciesIds.some((id) => id === kind)
  const jelly = kind === 'atolla' || kind === 'girdle'
  const material = new T.MeshLambertMaterial({
    transparent: jelly,
    depthWrite: !jelly,
    forceSinglePass: jelly,
    vertexColors: kind !== 'survey',
    side:
      kind === 'survey' ||
      kind === 'gypsum' ||
      kind === 'turf' ||
      kind === 'coral' ||
      animal ||
      kind === 'sprat' ||
      exposed ||
      kind === 'wreck' ||
      kind === 'kelp' ||
      kind === 'fish'
        ? T.DoubleSide
        : T.FrontSide,
  })
  material.customProgramCacheKey = () => kind
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      `
      uniform float clock;
      uniform vec3 drift;
      ${kind === 'squid' ? 'uniform vec4 ink;' : ''}
      varying vec3 world;
      varying vec2 localDetail;
      varying vec3 skinPoint;
    ` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      ${kind === 'star' ? 'skinPoint = position;' : ''}
      ${
        kind === 'coral'
          ? `
        localDetail = uv;
        skinPoint = position;
      `
          : ''
      }
      ${
        kind === 'crab'
          ? `
        ${crabStep}
        float stride = 1.-smoothstep(.0,.49,abs(run));
        transformed.x += sideways;
        skinPoint = position;
        if (abs(uv.x)>4.5) {
          transformed.y += uv.y*(.011+.012*sin(2.6*clock+seed+uv.x));
        } else {
          float stepTime = 16.*clock+seed+3.14159*abs(uv.x);
          transformed.x += .016*uv.y*stride*sin(stepTime)*sign(uv.x);
          transformed.y += .018*uv.y*stride*max(0.,cos(stepTime)*sign(uv.x));
        }
      `
          : ''
      }
      ${
        kind === 'anemone'
          ? `
        float pulse = 1.9*clock + dot(instanceMatrix[3].xz,vec2(.67,1.5));
        float flex = smoothstep(.042,.17,position.y);
        transformed.xz += flex*(.093*drift.xz+vec2(.019*sin(pulse+position.z*16.),.012*cos(1.3*pulse+position.x*14.)));
      `
          : ''
      }
      ${
        kind === 'turf'
          ? `
        vec2 anchor = instanceMatrix[3].xz;
        float phase = dot(anchor,vec2(1.3,.72)) + clock*1.45;
        transformed.xz += position.y*position.y*(vec2(.46*sin(phase),.28*cos(1.13*phase)) + 1.84*drift.xz);
      `
          : ''
      }
      ${
        kind === 'kelp'
          ? `
        float phase = position.x * .7 + position.z * .46 + clock * .83;
        transformed.xz += uv.y * (vec2(.115 * sin(phase), .075 * cos(phase * 1.4)) + drift.xz * .49);
        localDetail = uv;
      `
          : ''
      }
      ${
        kind === 'fish' || kind === 'sprat'
          ? `
        localDetail = position.xy;
        skinPoint = vec3(uv, 0.);
        float individual = float(gl_InstanceID);
        float beat = clock * (10.6 + 1.4*sin(individual)) + individual + position.x * 5.;
        float bend = smoothstep(-.08, .5, -position.x);
        transformed.z += .091 * bend * sin(beat);
        transformed.x += .022 * bend * sin(beat)*sin(beat);
        localDetail.y += .003 * sin(individual*2.);
      `
          : ''
      }
      ${
        animal
          ? `
        skinPoint = position;
        float swimTime = clock + 8.9*length(modelMatrix[0].xyz);
        ${animalMotion(kind)}
      `
          : ''
      }
      ${
        kind === 'orca' || kind === 'dolphin'
          ? `
        float stroke = sin(swimTime * ${kind === 'orca' ? '2.45' : '4.1'} + position.x * 2.4);
        float flex = smoothstep(.04, 1.34, -position.x);
        transformed.y += .24 * flex * stroke;
        transformed.x += .065 * flex * stroke * stroke;
        transformed.y -= .11 * smoothstep(.15,.48,abs(position.z)) * smoothstep(.0,.32,position.x) * cos(swimTime*1.67);
      `
          : ''
      }
      ${
        kind === 'hammerhead' || kind === 'tuna'
          ? `
        float beat = sin(swimTime * ${kind === 'tuna' ? '7.4' : '3.2'} + position.x * 2.3);
        float flex = smoothstep(.07, 1.32, -position.x);
        transformed.z += .28 * flex * beat;
        transformed.x += .056 * flex * beat * beat;
      `
          : ''
      }
      ${
        kind === 'sixgill'
          ? `
        float beat = sin(1.93*swimTime + position.x*1.84);
        float flex = smoothstep(-.38,2.34,-position.x);
        transformed.z += .49*flex*beat;
        transformed.x += .093*flex*beat*beat;
      `
          : ''
      }
      ${
        kind === 'seadevil'
          ? `
        transformed.z += .019*smoothstep(.018,.14,-position.x)*sin(5.*swimTime+position.x*33.);
        transformed.y += .008*smoothstep(.044,.071,abs(position.z))*cos(4.3*swimTime);
      `
          : ''
      }
      ${
        kind === 'sunfish'
          ? `
        transformed.z += .24 * smoothstep(.43,1.35,abs(position.y)) * sin(3.*swimTime + 2.*position.x);
        transformed.z += .06 * smoothstep(.48,.76,-position.x) * cos(2.*swimTime);
      `
          : ''
      }
      ${
        kind === 'oarfish'
          ? `
        transformed.z += .11*sin(swimTime*1.52+position.x*1.86);
        transformed.z += .067*sin(swimTime*6.3+position.x*9.)*smoothstep(.0,.08,position.y-.2*sqrt(clamp((position.x+2.7)/5.,0.,1.)));
      `
          : ''
      }
      ${
        kind === 'shark'
          ? `
        float bend = smoothstep(-.9,4.6,-position.x);
        transformed.z += bend * sin(swimTime * 2.28 + position.x * .82);
        transformed.x += .17 * bend * bend;
      `
          : ''
      }
      ${
        kind === 'manta'
          ? `
        float span = max(0.,abs(position.z)-.41);
        float beat = sin(2.21*swimTime-.72*span+position.x*.42);
        transformed.y += .235*span*span*beat;
        transformed.z *= 1.-.071*span*beat*beat;
        transformed.y += .19*smoothstep(1.,3.,-position.x)*cos(1.6*swimTime+position.x);
      `
          : ''
      }
      ${
        kind === 'turtle'
          ? `
        float stroke = sin(2.91*swimTime-2.2*abs(position.z));
        float tip = smoothstep(.4,1.24,abs(position.z));
        transformed.y += tip*.49*stroke;
        transformed.x += tip*.18*cos(2.91*swimTime);
      `
          : ''
      }
      ${
        kind === 'squid'
          ? `
        float arm = uv.x;
        float reach = uv.y;
        float tentacle = 1. - step(2.5, arm);
        float flex = reach * smoothstep(0., .52, reach);
        float wave = 2.65*swimTime - (4.1 + 3.8*tentacle)*reach + 1.87*arm;
        float sweep = 1.63*swimTime - 3.7*reach + .76*arm;
        float bend = .72*sin(wave) + .28*sin(sweep);
        transformed.y += flex * (.34 + .41*tentacle) * bend;
        transformed.z += flex * (.22 + .23*tentacle) * cos(sweep + .38*sin(wave));
        transformed.x -= flex * reach * (.14 + .17*tentacle) * bend*bend;
        transformed.yz *= 1.+.074*sin(3.*swimTime+position.x)*smoothstep(.0,1.,-position.x);
        if (ink.w >= 0. && ink.w < 2.6 && distance(modelMatrix[3].xyz, ink.xyz) < 12.) {
          float squeeze = smoothstep(.0,.26,ink.w) * (1.-smoothstep(.35,1.25,ink.w));
          transformed.yz *= 1. - .21*squeeze*smoothstep(.18,1.,-position.x);
          float lag = ink.w - reach*(.19 + .21*tentacle);
          float trail = smoothstep(.0,.29,lag) * (1.-smoothstep(.82,2.1,lag));
          transformed.yz *= 1. - .59*trail*smoothstep(.0,.55,reach);
          transformed.x += (.16 + .14*tentacle)*trail*reach;
        }
      `
          : ''
      }
      #include <project_vertex>
      ${
        kind === 'fish'
          ? `
        vec3 centre = (modelViewMatrix * instanceMatrix[3]).xyz;
        float gap = length(centre);
        float avoid = 1. - smoothstep(.25,2.3,gap);
        mvPosition.xyz += centre * avoid / max(.01,gap);
        mvPosition.xy += avoid * vec2(.49*sin(individual*17.), .32*cos(individual*11.));
        gl_Position = projectionMatrix * mvPosition;
      `
          : ''
      }
      world = (vec4(mvPosition.xyz, 1.) * viewMatrix).xyz + cameraPosition;
    `,
      )
    shader.fragmentShader =
      water +
      'uniform bool hdr; uniform sampler2D stone, grains;\nvarying vec3 world; varying vec2 localDetail; varying vec3 skinPoint;\n' +
      shader.fragmentShader
        .replace(
          '#include <lights_pars_begin>',
          T.ShaderChunk.lights_pars_begin.replace(
            'return distanceFalloff;',
            'return distanceFalloff / (1. + 2.2 * distanceFalloff);',
          ),
        )
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        ${
          animal
            ? `
          vec3 hide = skinPoint;
          vec2 grainUV = hide.xy + hide.z*vec2(.37,.92);
          vec3 grain = texture2D(swell, grainUV*.57).rgb;
          float flecks = texture2D(swell, grainUV*1.83).r;
          float pigment = .78 + .26*grain.r + .18*flecks;
          diffuseColor.rgb *= pigment;
          ${animalSkin(kind)}
        `
            : ''
        }
        ${
          kind === 'orca'
            ? `
          vec2 p = hide.xy-vec2(.653,.081);
          p.y += p.x*.22;
          float eyePatch = length(p*vec2(7.3,17.7));
          float saddle = length((hide.xy-vec2(-.406,.172))*vec2(5.5,12.));
          float flank = length((hide.xy-vec2(-.39,-.123))*vec2(2.75,13.));
          float blaze = min(eyePatch,flank+.19*sin(hide.x*11.));
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.83,.88,.83)*pigment,1.-smoothstep(.92,1.02,blaze));
          diffuseColor.rgb += vec3(.19,.22,.23)*(1.-smoothstep(.7,1.25,saddle));
        `
            : ''
        }
        ${
          kind === 'dolphin'
            ? `
          float stripe = smoothstep(-.043,.12,hide.y+.035*sin(hide.x*4.3)-.02);
          diffuseColor.rgb *= 1.-.39*stripe;
          float cheek = abs(hide.y-.064*(hide.x-.8));
          diffuseColor.rgb *= 1.-.45*(1.-smoothstep(.004,.025,cheek))*smoothstep(.49,.83,hide.x);
        `
            : ''
        }
        ${
          kind === 'tuna' || kind === 'hammerhead'
            ? `
          float flank = exp(-70.*hide.y*hide.y) * (1.-smoothstep(.28,.68,hide.x));
          diffuseColor.rgb += vec3(.25,.29,.32)*flank;
          float gill = abs(hide.x-.43+1.9*hide.y*hide.y);
          ${
            kind === 'tuna'
              ? `
            diffuseColor.rgb *= 1.-.53*(1.-smoothstep(.002,.009,gill))*smoothstep(.12,.16,abs(hide.z));
            diffuseColor.rgb += vec3(.14,.21,.24)*smoothstep(.82,1.,sin(121.*hide.x)) * flank * smoothstep(.02,.10,-hide.y);
          `
              : `
            diffuseColor.rgb *= 1.-.48*smoothstep(.16,.33,hide.y);
          `
          }
        `
            : ''
        }
        ${
          kind === 'seadevil'
            ? `
          float pores = texture2D(swell,grainUV*14.).g;
          if (vColor.r<.2) diffuseColor.rgb *= .29+.73*pores+.31*grain.r;
        `
            : ''
        }
        ${
          kind === 'sunfish'
            ? `
          diffuseColor.rgb *= .56+.62*grain.r+.45*grain.b;
          float rays = abs(sin(64.*(hide.x+.34*abs(hide.y))));
          diffuseColor.rgb *= 1.-.29*rays*smoothstep(.55,.89,abs(hide.y));
          float slit = abs(hide.x-.29+.63*hide.y*hide.y);
          diffuseColor.rgb *= 1.-.71*(1.-smoothstep(.003,.014,slit))*(1.-smoothstep(.07,.12,abs(hide.y)));
        `
            : ''
        }
        ${
          kind === 'oarfish'
            ? `
          if (vColor.b>.36) {
            float rib = sin(147.*hide.x+9.*hide.y);
            float bar = smoothstep(.79,.98,sin(hide.x*13.+1.6*grain.r));
            diffuseColor.rgb *= .94+.11*rib-.33*bar-.23*smoothstep(.72,.89,flecks);
          }
        `
            : ''
        }
        ${
          kind === 'shark'
            ? `
          float girth = atan(abs(hide.z),hide.y+.001);
          vec2 tile = vec2(hide.x,girth*.82)*5.3;
          tile.x += .28*sin(tile.y*.58)+.12*grain.r;
          tile.y += .15*sin(hide.x*5.)+.17*flecks;
          float spot = 1.-smoothstep(.08,.17,length(fract(tile)-.5));
          float bar = smoothstep(.45,.5,abs(fract(tile.x*.25)-.5));
          if (vColor.b>.035 && vColor.b<.32 && hide.y>-.31)
            diffuseColor.rgb += vec3(.55,.64,.57)*(spot+.16*bar)*pigment;
        `
            : ''
        }
        ${
          kind === 'turtle'
            ? `
          vec2 scute=hide.xz*vec2(4.7,6.2);
          scute.x+=.5*mod(floor(scute.y+.5),2.);
          scute+=.046*(grain.rb-.5);
          vec2 cell=abs(fract(scute+.5)-.5);
          float edge=max(cell.x,.55*cell.x+.92*cell.y);
          if(hide.y>.09 && hide.x<.58 && abs(hide.z)<.47) {
            float growth = sin(55.*edge+grain.r*6.);
            diffuseColor.rgb *= .72+.55*grain.b+.34*flecks+.13*growth;
            diffuseColor.rgb += vec3(.24,.17,.058)*smoothstep(.456,.496,edge);
          } else if (vColor.g>.08 && vColor.b<.2) {
            vec2 scaleCell = (hide.xy+hide.z*vec2(.46,.76))*20.+.21*grain.rb;
            scaleCell.x += .5*mod(floor(scaleCell.y),2.);
            float border = length(fract(scaleCell)-.5);
            diffuseColor.rgb *= .54+.75*smoothstep(.32,.55,border);
          }
        `
            : ''
        }
        ${
          kind === 'manta'
            ? `
          float w=abs(hide.z);
          float blaze=hide.x+.33*w+.055*grain.r;
          if(hide.y>.0 && w>.3) {
            diffuseColor.rgb += vec3(.5,.56,.56)*smoothstep(.29,.53,blaze)
              *(1.-smoothstep(.71,.86,blaze))*(1.-smoothstep(.81,1.56,w));
            diffuseColor.rgb += vec3(.14,.18,.19)*smoothstep(1.9,2.67,w);
          } else if (vColor.r>.3) {
            diffuseColor.rgb *= 1.-.65*smoothstep(.68,.79,flecks);
          }
        `
            : ''
        }
        ${
          kind === 'squid'
            ? `
          if (vColor.r>.25) {
            float freckle = smoothstep(.58,.83,grain.b+.36*flecks);
            diffuseColor.rgb *= vec3(.91,.82,.74)+vec3(.24,.43,.52)*grain.r-.42*freckle;
          }
        `
            : ''
        }
        vec2 coord = world.xz + world.y * vec2(.78,.42);
        vec2 uvWave = projectSun(world) * .124;
        float broad = texture2D(swell, coord * .063).r;
        float caustic = texture2D(swell, uvWave + clock * vec2(.015, .005)).b;
        caustic *= texture2D(swell, uvWave.yx * 1.18 - clock * .013).b + .54;
        float surfaceLight = smoothstep(-20.,-3.,world.y);
        caustic = mix(caustic,.12,turbidity*.81);
        diffuseColor.rgb *= mix(.68,.45 + caustic * 1.96 + .96*caustic*caustic,surfaceLight) * (.68 + .6 * broad);
        ${
          kind === 'sand'
            ? `
          vec3 seabed = texture2D(grains,world.xz*.26).rgb;
          float grain = seabed.g;
          float eddy = texture2D(swell, world.xz * .109).r;
          float ridges = sin(28. * world.z + 11. * world.x + 11. * broad + 2.5 * eddy);
          vec3 sand = .15 + 2.65 * seabed * seabed;
          diffuseColor.rgb *= sand * (.73 + .27 * grain + eddy * .24 + .095 * smoothstep(.16,.72,broad) * ridges);
          vec3 slope = abs(normalize(vNormal * mat3(viewMatrix)));
          float exposed = 1.-smoothstep(.59,.92,slope.y+.14*(eddy-.5));
          if (exposed > .0) {
            vec2 q = vec2(0.,world.y*.29+.08*broad);
            vec3 strata = mix(texture2D(stone,q+vec2(world.x*.19,0.)).rgb,
                              texture2D(stone,q+vec2(world.z*.19,0.)).rgb,
                              slope.x/(slope.x+slope.z+.001));
            diffuseColor.rgb = mix(diffuseColor.rgb,vColor.rgb*(.08+2.1*strata*strata),exposed);
          }
        `
            : ''
        }
        ${
          kind === 'wreck' || kind === 'airframe'
            ? `
          vec2 plate = world.xy + world.z*vec2(.63,.74);
          float scale = texture2D(swell,plate*.18).r;
          float pits = texture2D(swell,plate*1.35).r;
          float paint = smoothstep(.014,.1,vColor.g);
          float rust = paint*smoothstep(.42,.71,.47*scale+.24*pits+.29*broad);
          float streak = texture2D(swell,plate*vec2(2.,.25)).r;
          vec3 oxide = ${
            kind === 'airframe'
              ? 'mix(vec3(.05,.072,.067),vec3(.39,.42,.34),pits)'
              : 'mix(vec3(.11,.021,.006),vec3(.72,.165,.028),pits)'
          };
          diffuseColor.rgb = mix(diffuseColor.rgb,oxide,rust*(.68+.31*streak));
          diffuseColor.rgb *= .56+.74*streak+.59*texture2D(swell,plate*.87).g;
          float patina = texture2D(stone,plate*.78).r;
          float exposed = smoothstep(.5,.82,broad*.46+patina*.54+.12*pits);
          diffuseColor.rgb *= .66+.79*patina;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.116,.144,.077)*(.5+pits),exposed*paint*.55);
          float seam = smoothstep(.465,.5,abs(fract(world.y*1.5)-.5));
          diffuseColor.rgb *= 1.-.24*seam;
          diffuseColor.rgb = mix(vec3(.008,.019,.018),diffuseColor.rgb,.22+.78*paint);
        `
            : ''
        }
        ${
          stoneSurface
            ? `
          vec3 w = abs(vNormal * mat3(viewMatrix));
          w *= w;
          w /= max(.001,dot(w,vec3(1.)));
          vec3 q = world * vec3(.21,.31,.21);
          q.y += .035*broad;
          vec3 stoneColor = texture2D(stone,q.zy).rgb*w.x + texture2D(stone,q.xz).rgb*w.y
            + texture2D(stone,q.xy).rgb*w.z;
          float bedding = world.y+.13*world.x-.09*world.z+.26*broad;
          float seam = smoothstep(.32,.5,abs(fract(bedding*.89+.13*stoneColor.r)-.5));
          float silt = w.y*smoothstep(.34,.83,broad)*smoothstep(-24.,-6.,world.y);
          diffuseColor.rgb *= (.13+4.15*stoneColor*stoneColor)*(1.-.29*seam);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.26,.23,.16),silt*.42);
          ${
            kind === 'rock'
              ? `
            float growth = smoothstep(-25.,-9.,world.y)*(1.-shadeAt(world));
            float colony = .43*broad+.36*stoneColor.g+.21*texture2D(swell,(world.xy+.83*world.zy)*.43).r;
            vec3 crust = mix(vec3(.047,.081,.024),vec3(.51,.15,.19),smoothstep(.46,.57,colony));
            crust = mix(crust,vec3(.99,.45,.096),smoothstep(.65,.75,colony));
            crust = mix(crust,vec3(.76,.59,.54),smoothstep(.54,.73,stoneColor.r));
            diffuseColor.rgb = mix(diffuseColor.rgb,crust*(.24+1.42*stoneColor.g)*(.43+caustic),
              .78*growth*smoothstep(.26,.45,colony));
          `
              : ''
          }
        `
            : ''
        }
        ${
          kind === 'coral'
            ? `
          vec2 skin = world.xy+world.z*vec2(.67,-.81);
          float folds = texture2D(swell,skin*.41).r;
          vec2 cup = skin*52.+folds*1.4;
          cup.x += .5*mod(floor(cup.y),2.);
          float polyp = length(fract(cup)-.5);
          float close = 1.-smoothstep(1.6,5.8,length(vViewPosition));
          float rim = smoothstep(.18,.31,polyp)*(1.-smoothstep(.33,.47,polyp));
          diffuseColor.rgb *= .71+.67*folds+close*(.43*rim-.28);
          diffuseColor.rgb += .28*vColor.rgb*smoothstep(.65,1.12,vColor.r);
          if (localDetail.x>.5) {
            vec3 p = skinPoint*19.;
            float ridges = sin(p.x+1.8*sin(p.y))+sin(p.y+2.*cos(p.z))+cos(p.z+1.6*sin(p.x));
            diffuseColor.rgb *= .58+.65*smoothstep(.09,.58,abs(ridges));
          }
        `
            : ''
        }
        ${
          kind === 'star' || kind === 'crab'
            ? `
          vec2 hide = (skinPoint.xz+vec2(.52,.8)*skinPoint.y)*${kind === 'star' ? '1.4' : '8.'};
          float mottling = texture2D(swell,hide*.54).g;
          float granules = texture2D(swell,hide*2.1).r;
          diffuseColor.rgb *= .48+.67*mottling+.35*granules;
          diffuseColor.rgb += vec3(.46,.31,.15)*smoothstep(.65,.9,granules)*smoothstep(.4,.6,mottling);
        `
            : ''
        }
        ${
          kind === 'fan'
            ? `
          float pores = texture2D(swell,(world.xy+.62*world.zy)*2.7).r;
          diffuseColor.rgb *= .61+.81*pores;
          diffuseColor.rgb += vec3(.35,.23,.16)*smoothstep(.77,.93,pores);
        `
            : ''
        }
        ${
          kind === 'fish' || kind === 'sprat'
            ? `
          float eye = length(localDetail - vec2(.361,.023));
          float edge = max(fwidth(eye), .003);
          float stripe = 1. - smoothstep(.001, .008 + edge, abs(localDetail.y - .01));
          float bands = sin(localDetail.x*34.+localDetail.y*4.+.6*sin(22.*localDetail.y));
          float detail = 1.-smoothstep(.015,.048,edge);
          vec2 scales = localDetail*vec2(56.,71.);
          scales.x += .5*mod(floor(scales.y),2.);
          diffuseColor.rgb *= 1.-.14*detail*smoothstep(.39,.51,length(fract(scales)-.5));
          float pattern = skinPoint.x;
          if (pattern < .5) diffuseColor.rgb += stripe * vec3(.32,.44,.37) * (1. - smoothstep(.25,.30,localDetail.x));
          else if (pattern < 1.5) diffuseColor.rgb *= 1.-.71*smoothstep(.24,.66,bands)*smoothstep(-.02,.04,localDetail.y);
          else if (pattern < 2.5) diffuseColor.rgb *= 1.-.86*smoothstep(.25,.55,bands);
          else if (pattern < 3.5) diffuseColor.rgb += vec3(.21,.39,.48)*smoothstep(.3,.8,sin(localDetail.y*89.));
          else if (pattern < 4.5) diffuseColor.rgb += vec3(.56,.35,.025)*stripe;
          else if (pattern < 5.5) {
            float line = localDetail.y*193. + 1.4*cos(localDetail.x*5.);
            float bar = smoothstep(.28,.89,sin(line))*detail*(1.-smoothstep(.27,.37,abs(localDetail.x)));
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.75,.119),bar*.87);
            diffuseColor.rgb += vec3(.37,.29,.018)*smoothstep(.29,.39,abs(localDetail.x));
          } else {
            diffuseColor.rgb += vec3(.42,.19,.11)*stripe;
            diffuseColor.rgb *= 1.-.19*smoothstep(.34,.86,bands);
          }

          float operculum = abs(localDetail.x-.278+2.3*localDetail.y*localDetail.y);
          diffuseColor.rgb *= 1.-.56*(1.-smoothstep(.002,.008+edge,operculum))*(1.-smoothstep(.047,.105,abs(localDetail.y)));
          float jaw = abs(localDetail.y+.011-.19*(localDetail.x-.445));
          diffuseColor.rgb *= 1.-.64*detail*(1.-smoothstep(.001,.006+edge,jaw))*smoothstep(.411,.454,localDetail.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.53,.37,.11), detail*(1.-smoothstep(.024, .026 + edge, eye)));
          diffuseColor.rgb *= 1.-detail*(1.-smoothstep(.013, .013 + edge, eye));
          ${animalSkin(kind)}
        `
            : ''
        }
        ${
          kind === 'kelp'
            ? `
          float midrib = 1. - smoothstep(.015,.085,abs(localDetail.x));
          float ribs = sin(localDetail.y * 145. - abs(localDetail.x) * 4.);
          float spots = texture2D(swell, localDetail * vec2(.19, .68)).r;
          float veins = sin(91.*localDetail.x+3.*spots+5.*localDetail.y);
          diffuseColor.rgb *= 1.-.08*veins*(1.-smoothstep(.02,.11,fwidth(localDetail.x)));
          diffuseColor.rgb *= .57 + .88 * spots + .60 * midrib + .10 * ribs;
          diffuseColor.rgb += vec3(.045,.034,.006) * midrib;
        `
            : ''
        }
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        ${
          ['rock', 'mineral', 'sand', 'wreck', 'airframe'].includes(kind)
            ? `
          float relief = ${stoneSurface ? 'stoneColor.g*.033' : kind === 'sand' ? 'grain*.013' : '(patina+.16*pits)*.011'};
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
          vec3 across = cross(dy,normal), along = cross(normal,dx);
          float area = dot(across,dx);
          vec3 slopeDetail = (dFdx(relief)*across + dFdy(relief)*along)*sign(area)/max(abs(area),.0000001);
          float weight = (1.-smoothstep(3.,13.,length(vViewPosition)))/max(1.,length(slopeDetail)*1.7);
          normal = normalize(normal - slopeDetail*weight);
        `
            : ''
        }
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        ${
          animal || kind === 'fish'
            ? `
          vec3 sight = normalize(vViewPosition);
          float rim = pow(1.-clamp(dot(normal,sight),0.,1.),3.);
          vec3 halfLight = normalize(sight + mat3(viewMatrix)*sun);
          float sheen = pow(max(0.,dot(normal,halfLight)), ${kind === 'tuna' || kind === 'fish' || kind === 'oarfish' ? '49.' : '23.'});
          outgoingLight += vec3(.49,.85,1.) * (.18*rim+${kind === 'turtle' ? '.038' : kind === 'fish' ? '1.85' : '.24'}*sheen) * (.38+.62*surfaceLight);
        `
            : ''
        }
        ${
          kind === 'fish'
            ? `
          if (pattern>4.5 && pattern<5.5) {
            float broadside = pow(max(0.,dot(normal,sight)),2.);
            outgoingLight += diffuseColor.rgb*vec3(.43,.56,.69)*(.23+.77*broadside)*(.49+surfaceLight);
          }
        `
            : ''
        }
        ${
          kind === 'sprat'
            ? `
          vec3 bisector = normalize(mat3(viewMatrix) * sun + normalize(vViewPosition));
          float glint = pow(max(0., dot(normal, bisector)), 21.);
          outgoingLight += vec3(.65,.96,1.) * (.043 + 2.82 * glint);
        `
            : ''
        }
        float gap = max(0., hull.y - world.y);
        vec2 offset = projectSun(world - hull) / (.19 + .18 * gap);
        outgoingLight *= 1. - .62 * exp(-dot(offset, offset) - 1.6 * gap);
        ${
          kind === 'coral' ||
          kind === 'turf' ||
          kind === 'anemone' ||
          kind === 'star' ||
          kind === 'crab'
            ? `
          outgoingLight += diffuseColor.rgb * vec3(.71,.46,.36);
        `
            : ''
        }
        ${
          kind === 'wreck' || kind === 'airframe'
            ? `
          outgoingLight += diffuseColor.rgb*vec3(.38,.36,.28);
        `
            : ''
        }
        ${
          kind === 'coral' || kind === 'fan' || kind === 'anemone'
            ? `
          float edgeLight = 1.-abs(dot(normal,normalize(vViewPosition)));
          vec3 tissue = diffuseColor.rgb * vec3(1.42,1.08,.82);
          outgoingLight += tissue * (.42 + 1.5*edgeLight*edgeLight);
        `
            : ''
        }
        float shade = shadeAt(world);
        float nearField = 1.-smoothstep(1.7,7.5,distance(hull,world));
        vec3 ambient = mix(vec3(.24,.49,.63),vec3(.12,.58,.34),smoothstep(7.,34.,-world.y));
        outgoingLight *= mix(ambient,vec3(1.),max(surfaceLight,nearField));
        float twilight = 1.-daylightLevel*sunlight*(1.-.39*whaleShade);
        outgoingLight *= mix(vec3(1.),vec3(.0003,.0012,.0016),twilight);
        #if NUM_SPOT_LIGHTS > 0
          vec3 toLamp = spotLights[0].position + vViewPosition;
          float dLamp = max(.1,length(toLamp));
          float incidence = dot(toLamp/dLamp,spotLights[0].direction);
          float cone = .74*smoothstep(spotLights[0].coneCos,spotLights[0].penumbraCos,incidence)
                     + .26*smoothstep(.69,.98,incidence);
          outgoingLight += max(.24+1.13*twilight,shade) * diffuseColor.rgb * spotLights[0].color * cone
            * (.22+.78*max(0.,dot(normal,toLamp/dLamp))) / (4.+.82*dLamp*dLamp);
          ${
            kind === 'wreck' || kind === 'airframe'
              ? `
            vec3 lampHalf = normalize(toLamp/dLamp + normalize(vViewPosition));
            float specular = pow(max(0.,dot(normal,lampHalf)),28.);
            outgoingLight += spotLights[0].color*cone*(.035+.11*patina)*specular
              * (1.-.86*rust)/(2.+dLamp*dLamp);
          `
              : ''
          }
        #endif
        if (shade > .0) {
          float beam = daylightAt(world)*rayStrength;
          float lamp = 1.-smoothstep(.7,5.,distance(hull,world));
          outgoingLight *= mix(vec3(1.),vec3(.34,.51,.66),shade*(1.-max(beam,.81*lamp)));
          outgoingLight += shade * (.32+caustic) * (beam*vec3(.12,.44,.36)+vec3(.005,.016,.022)*daylightLevel);
        }
        ${
          kind === 'gypsum'
            ? `
          vec3 eyeDir = normalize(vViewPosition);
          vec3 facet = normal * mat3(viewMatrix);
          float rim = pow(1.-abs(dot(eyeDir,normal)), 3.);
          vec3 reflected = reflect(-eyeDir,normal) * mat3(viewMatrix);
          vec2 grainUV = vec2(dot(world,vec3(.35,-.18,.44)),world.y+.31*world.z);
          float inclusion = texture2D(swell,grainUV*.43+.019*reflected.xy).r;
          float striae = texture2D(swell,grainUV*vec2(.83,5.4)).g;
          float glint = pow(max(0.,dot(reflected,normalize(vec3(.46,.82,.39)))),12.);
          float bounce = .5+.5*dot(facet,normalize(vec3(.35,.5,-.73)));
          vec3 face = mix(vec3(.07,.29,.54),vec3(.81,.91,1.),bounce*bounce)*(.49+.31*abs(facet.x)+.22*rim);
          outgoingLight = outgoingLight*(.27+.56*inclusion) + face*(.22+.12*striae+.27*inclusion)
            + vec3(.6,.85,1.)*(.38*rim+.62*glint);
        `
            : ''
        }
        ${
          kind === 'dragonfish'
            ? `
          float wave=.57+.43*sin(3.9*clock+hide.x*42.);
          float spots=step(.8,vColor.b)*step(.64,vColor.g)*(1.-step(.1,vColor.r));
          float cheek=step(.95,vColor.r)*(1.-step(.1,vColor.g));
          outgoingLight+=vec3(.04,1.1,1.7)*spots*(.27+.73*wave);
          outgoingLight+=vec3(1.4,.022,.035)*cheek;
          outgoingLight+=vec3(.038,.092,.15)*rim;
          float scales=texture2D(swell,hide.xy*vec2(3.8,9.)).r;
          outgoingLight*=.74+.47*scales;
          #if NUM_SPOT_LIGHTS > 0
          if(vColor.r>.54 && vColor.g>.53)outgoingLight+=vec3(.42,.57,.64)*(.035+cone*min(.72,spotLights[0].color.g));
          #endif
          outgoingLight+=vec3(.56,.062,.014)*exp(-155.*length(vec3(hide.xy,abs(hide.z))-vec3(.18,.011,.024)));
        `
            : ''
        }
        ${
          jelly
            ? `
          float nearHull=1.-smoothstep(.5,3.,distance(hull,world));
          float beam=0.;
          #if NUM_SPOT_LIGHTS > 0
            beam=cone*min(1.,spotLights[0].color.g/(2.+dLamp*dLamp));
          #endif
          ${
            kind === 'atolla'
              ? `
            float a=atan(hide.z,hide.x);
            float r=length(hide.xz);
            float lobes=pow(.5+.5*cos(24.*a),4.);
            float pulse=pow(.5+.5*cos(3.*a-6.4*clock+r*53.),4.);
            float bell=step(-.021,hide.y);
            float ring=exp(-156.*abs(r-.061));
            float flash=(.17+nearHull)*(.12+pulse)*bell;
            outgoingLight=vec3(.46,.013,.068)*(.21+.9*beam)*(.37+lobes+.8*rim);
            outgoingLight+=vec3(.048,.51,1.58)*flash*(ring*3.+lobes+.54);
            outgoingLight+=vec3(.14,.025,.08)*(1.-bell);
            diffuseColor.a=.42+.26*rim+.21*lobes;
          `
              : `
            float u=hide.z/.735;
            float h=.048*sqrt(max(.001,1.-u*u))*(.8+.48*exp(-u*u*130.));
            float v=hide.y/h;
            float comb=smoothstep(.52,.92,abs(v));
            float cilia=.5+.5*cos(u*294.-clock*18.+v*2.);
            float wave=.5+.5*sin(15.*u-3.3*clock);
            vec3 rainbow=.5+.5*cos(vec3(0.,2.09,4.18)+u*12.-clock*3.1+v);
            float canal=exp(-15.*abs(v));
            outgoingLight=vec3(.076,.21,.39)*(.25+rim)+rainbow*rainbow*comb*(.18+beam)*(.32+cilia);
            outgoingLight+=vec3(.035,.64,1.18)*(.21+.79*nearHull)*(.21+.79*wave)*(comb+canal*.7);
            float threads=pow(.5+.5*cos(35.*v+sin(19.*u)),9.);
            outgoingLight+=vec3(.15,.19,.4)*threads*(.2+beam);
            diffuseColor.a=.24+.44*comb+.17*canal+.19*rim;
          `
          }
        `
            : ''
        }
        ${
          kind === 'seadevil'
            ? `
          float d = length(hide-vec3(.116,.088,0.));
          outgoingLight += vec3(.28,.92,1.)*(1.-smoothstep(.0057,.0061,d));
          outgoingLight += vec3(.018,.092,.104)*exp(-d*25.);
        `
            : ''
        }
        ${
          kind === 'sixgill'
            ? `
          #if NUM_SPOT_LIGHTS > 0
            float eye = length(vec3(hide.xy,abs(hide.z))-vec3(1.68,.05,.253));
            outgoingLight += vec3(.24,.52,.35)*(1.-smoothstep(.014,.023,eye))*cone*
              min(1.,spotLights[0].color.g/(2.+dLamp*dLamp));
          #endif
        `
            : ''
        }
        ${
          kind === 'mineral'
            ? `
        if(world.y < -42. && shade > .0) {
          float deep=smoothstep(42.,58.,-world.y);
          float band=world.y+.21*world.x+.15*world.z+.31*broad;
          float vein=pow(.5+.5*cos(6.1*band+2.4*stoneColor.r),8.);
          vec3 face=normal*mat3(viewMatrix);
          float indirect=.18+.82*max(0.,dot(face,normalize(vec3(-.46,.32,.49))));
          vec2 delta=(world.xz-vec2(65.,-23.))/vec2(12.,10.);
          float basin=1.-smoothstep(.6,1.3,length(delta));
          float edge=exp(-1.9*abs(world.y+91.65+.53*(broad-.5)))*basin;
          outgoingLight*=1.+deep*vec3(.56,.43,.27)*vein;
          #if NUM_SPOT_LIGHTS > 0
            outgoingLight+=deep*diffuseColor.rgb*spotLights[0].color*cone*(.18+.82*max(0.,dot(normal,toLamp/dLamp)))/(6.+.51*dLamp*dLamp);
          #endif
          outgoingLight+=deep*diffuseColor.rgb*indirect*vec3(.04,.13,.19);
          outgoingLight+=vec3(.23,.45,.31)*edge*(.3+stoneColor.g);
          float calcite=1.-smoothstep(3.,10.,length(world.xz-vec2(42.,-23.)));
          outgoingLight+=deep*calcite*vec3(.04,.13,.21)*pow(max(.0,1.-abs(dot(normal,normalize(vViewPosition)))),3.)*(.23+stoneColor.g);
          outgoingLight+=deep*calcite*vec3(.19,.11,.045)*indirect*diffuseColor.rgb*(.4+vein);
          float underlit=smoothstep(76.,87.,-world.y)*(.2+.8*max(.0,-face.y));
          outgoingLight+=vec3(.012,.16,.18)*basin*underlit*(.4+.62*broad)*(.22+2.9*stoneColor.g+.24*vein);
          vec3 drift=world-vec3(53.,-69.,12.);
          outgoingLight+=vec3(.002,.09,.055)*exp(-.026*dot(drift,drift))*(.5+broad);
        }
        `
            : ''
        }
        float peak = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        if (peak > .49) {
          float range = hdr ? 3.1 : .51;
          outgoingLight *= (.49 + range*(peak-.49)/(peak-.49+range))/peak;
        }
        float dist = length(world - cameraPosition);
        ${
          exposed
            ? `
          if (world.y > -.7) {
            vec2 wall = vec2(world.x + world.z*.81, world.y);
            float grit = texture2D(stone,wall*.34).g;
            float damp = smoothstep(-.24,.62,world.y-.35*grit);
            vec3 dry = vColor.rgb*(.48+1.38*grit);
            ${
              kind === 'mineral'
                ? `
              vec2 block = wall*vec2(2.9,4.7);
              block.x += floor(block.y)*.47;
              vec2 seam = abs(fract(block)-.5);
              float joint = smoothstep(.417,.50,max(seam.x,seam.y));
              float age = texture2D(swell,wall*.39).g;
              dry *= (.8+.42*age)*(1.-joint*(.08+.25*grit));
            `
                : ''
            }
            vec3 n = normal * mat3(viewMatrix);
            dry *= vec3(.66,.69,.73) + vec3(.83,.77,.65)*max(.0,dot(n,sun));
            dry *= .67+.33*smoothstep(.0,1.7,world.y+.36*grit);
            dry = mix(dry,vec3(.56,.74,.81),smoothstep(24.,98.,dist)*.89);
            outgoingLight = mix(outgoingLight,dry*sunlight,damp);
          }
        `
            : ''
        }
        float waterPath = dist;
        ${
          exposed
            ? `
          if (max(cameraPosition.y,world.y) > .0) {
            float submerged = max(0.,-min(cameraPosition.y,world.y))/max(.001,abs(world.y-cameraPosition.y));
            waterPath *= mix(1.,submerged,smoothstep(-2.6,-.42,cameraPosition.y));
          }
        `
            : ''
        }
        vec3 direction = (world-cameraPosition)/max(.001,dist);
        float opticalPath = waterPath * (1.-.52*smoothstep(.05,.55,daylightLevel)*smoothstep(.18,.84,direction.y));
        vec3 transmittance = exp(-opticalPath * extinction);
        transmittance *= 1.-smoothstep(2.15,3.3,opticalPath*extinction.g);
        outgoingLight = outgoingLight * transmittance + (1. - transmittance) * scatter(direction);
        outgoingLight += sunlight*shafts(direction,dist);
        outgoingLight = river(outgoingLight,direction,dist);
        outgoingLight = suspended(inkCloud(outgoingLight,direction,dist),direction,dist);
        #include <opaque_fragment>
      `,
        )
        .replace('#include <fog_fragment>', '')
  }
  return material
}

function nearby(mesh: T.InstancedMesh, radius: number) {
  const sphere = new T.Sphere()
  mesh.geometry.computeBoundingSphere()
  const bound = mesh.geometry.boundingSphere!
  const source = mesh.instanceMatrix.array.slice(0, mesh.count * 16)
  const colors = mesh.instanceColor?.array.slice()
  mesh.frustumCulled = false
  const matrix = new T.Matrix4()
  return (eye: T.Vector3, view: T.Frustum) => {
    let count = 0
    for (let i = 0; i < source.length; i += 16) {
      const dx = source[i + 12] - eye.x,
        dz = source[i + 14] - eye.z
      if (dx * dx + dz * dz > radius * radius) continue
      sphere.copy(bound).applyMatrix4(matrix.fromArray(source, i))
      const distance = eye.distanceTo(sphere.center)
      if (distance > radius + sphere.radius) continue
      sphere.radius += 1.1 + distance * 0.14
      if (!view.intersectsSphere(sphere)) continue
      mesh.instanceMatrix.array.set(source.subarray(i, i + 16), count * 16)
      if (colors && mesh.instanceColor) {
        const j = (i / 16) * 3
        mesh.instanceColor.array.set(colors.subarray(j, j + 3), count * 3)
      }
      count++
    }
    mesh.count = count
    mesh.visible = count > 0
    if (count) {
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, count * 16)
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges()
        mesh.instanceColor.addUpdateRange(0, count * 3)
        mesh.instanceColor.needsUpdate = true
      }
    }
  }
}

function reef(scene: T.Group, uniforms: WaterUniforms) {
  const random = randomSequence(191)
  const sand = wetMaterial(uniforms, 'sand')
  const tiles = new Map<number, T.Mesh>()
  function buildTile(x0: number, z0: number) {
    const floor = new T.PlaneGeometry(32, 32, 32, 32)
      .rotateX(-Math.PI / 2)
      .translate(x0 + 16, 0, z0 + 16)
    const sites = wrecks.filter(
      (s) => Math.abs(s.x - x0 - 16) < s.range + 21 && Math.abs(s.z - z0 - 16) < s.range + 21,
    )
    const near = rocks.filter((r) => Math.abs(r.x - x0 - 16) < 32 && Math.abs(r.z - z0 - 16) < 32)
    const p = floor.getAttribute('position')
    const colors = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i)
      p.setY(i, floorAt(x, z))
      let shade = 1
      for (const r of near) {
        const dx = (x - r.x - r.ry * 0.26) / r.rx,
          dz = (z - r.z - r.ry * 0.25) / r.rz
        const d = dx * dx + dz * dz
        if (d < 3.8) shade = Math.min(shade, 0.18 + 0.82 * T.MathUtils.smoothstep(d, 0.5, 3.8))
      }
      for (const s of sites) {
        const dx = x - s.x - 0.6,
          dz = z - s.z - 0.54
        const a = Math.cos(s.yaw) * dx - Math.sin(s.yaw) * dz
        const b = Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz
        const plane = s.id === 'sunderland'
        let d = (a / (plane ? 2.1 : s.beam * 0.54)) ** 2 + (b / (s.length * 0.5)) ** 2
        if (plane) d = Math.min(d, (a / 17) ** 2 + ((b - 2) / 3.7) ** 2)
        shade = Math.min(shade, 0.11 + 0.89 * T.MathUtils.smoothstep(d, 0.68, 2.1))
      }
      colors.setXYZ(i, 0.52 * shade, 0.47 * shade, 0.36 * shade)
    }
    if (x0 < 81 && x0 + 32 > 32 && z0 < -1 && z0 + 32 > -11) cutShafts(floor)
    floor.setAttribute('color', colors)
    floor.computeVertexNormals()
    floor.computeBoundingSphere()
    const tile = new T.Mesh(floor, sand)
    scene.add(tile)
    return tile
  }
  let lastTile = Infinity
  function stream(eye: T.Vector3) {
    const cx = Math.round(eye.x / 32),
      cz = Math.round(eye.z / 32)
    const key = cx + cz * 1024
    if (key === lastTile) return
    lastTile = key
    for (const [id, tile] of tiles) {
      const p = tile.geometry.boundingSphere!.center
      if (Math.abs(p.x / 32 - cx) > 2 || Math.abs(p.z / 32 - cz) > 2) {
        tile.removeFromParent()
        tile.geometry.dispose()
        tiles.delete(id)
      }
    }
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const id = key + i + j * 1024
        if (!tiles.has(id)) tiles.set(id, buildTile(32 * (cx + i) - 16, 32 * (cz + j) - 16))
      }
  }

  const color = new T.Color()
  const material = wetMaterial(uniforms, 'rock')
  const matrix = new T.Matrix4()
  const shape = new T.IcosahedronGeometry(1, 5)
  shape.deleteAttribute('normal')
  shape.deleteAttribute('uv')
  const boulder = mergeVertices(shape)
  const vertices = boulder.getAttribute('position')
  const tint = new T.Float32BufferAttribute(new Float32Array(vertices.count * 3), 3)
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i)
    const k = rockRadius(x, y, z)
    vertices.setXYZ(i, x * k, y * k, z * k)
    const algae = T.MathUtils.smoothstep(y + (k - 0.955) * 2, 0.1, 0.93)
    color.set(0x66625d).lerp(new T.Color(0x868564), algae)
    tint.setXYZ(i, color.r, color.g, color.b)
  }
  boulder.setAttribute('color', tint)
  boulder.computeVertexNormals()
  const crags = new T.InstancedMesh(boulder, material, rocks.length)
  const halfTurn = new T.Matrix4().makeRotationY(Math.PI)
  rocks.forEach((r, i) => {
    matrix.makeScale(r.rx, r.ry, r.rz)
    if (r.flipped) matrix.multiply(halfTurn)
    crags.setMatrixAt(i, matrix.setPosition(r.x, r.y, r.z))
    const tone = 0.78 + 0.18 * Math.sin(0.31 * r.x + 0.09 * r.z) + 0.08 * Math.cos(0.43 * r.y)
    crags.setColorAt(i, color.setRGB(tone, tone * 0.99, tone * (r.y < -24 ? 1.09 : 0.91)))
  })
  scene.add(crags)
  const invertebrates = rockLife(scene, uniforms, boulder)

  const pebble = new T.IcosahedronGeometry(1, 0)
  const base = new T.Float32BufferAttribute(
    new Float32Array(pebble.getAttribute('position').count * 3).fill(1),
    3,
  )
  pebble.setAttribute('color', base)
  const clearings: T.Vector3[] = []
  for (let i = -3; i <= 2; i++)
    for (let j = -3; j <= 2; j++) {
      for (const { matrix } of bottomPatch(i, j))
        clearings.push(new T.Vector3().setFromMatrixPosition(matrix))
    }
  const gravel = new T.InstancedMesh(pebble, material, 3400)
  for (let i = 0; i < gravel.count; i++) {
    const x = (random() - 0.5) * 52,
      z = (random() - 0.5) * 52
    let size = 0.018 + Math.pow(random(), 6) * 0.28
    if (
      size > 0.025 &&
      clearings.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (0.4 + 1.4 * size) ** 2)
    )
      size = 0.009
    matrix.makeScale(size, size * (0.29 + random() * 0.5), size * (0.66 + random() * 0.67))
    gravel.setMatrixAt(i, matrix.setPosition(x, floorAt(x, z), z))
    gravel.setColorAt(i, color.set(0x534e42).multiplyScalar(0.55 + 2 * random()))
  }
  scene.add(gravel)
  const growth = reefGrowth(
    scene,
    wetMaterial(uniforms, 'coral'),
    wetMaterial(uniforms, 'turf'),
    boulder,
  )
  const updateDetails = [
    nearby(flowstone(scene, material), 27),
    ...seaPens(scene, uniforms.clock).map((mesh) => nearby(mesh, 16)),
    nearby(crags, 32),
    nearby(gravel, 11),
    ...invertebrates,
    ...growth.map((mesh, i) => nearby(mesh, i === 3 ? 12 : 19)),
  ]
  const bottom = seabedLife(scene, (kind) => wetMaterial(uniforms, kind), uniforms.clock)
  const origin = new T.Vector3(Infinity, Infinity, Infinity)
  const orientation = new T.Quaternion()
  const view = new T.Frustum(),
    clip = new T.Matrix4(),
    projection = new T.Matrix4()
  return (camera: T.PerspectiveCamera) => {
    const eye = camera.position
    stream(eye)
    bottom(eye)
    for (const tile of tiles.values())
      tile.visible = tile.geometry.boundingSphere!.distanceToPoint(eye) < 35
    if (
      eye.distanceToSquared(origin) < 1 &&
      Math.abs(orientation.dot(camera.quaternion)) > 0.998 &&
      projection.equals(camera.projectionMatrix)
    )
      return
    origin.copy(eye)
    orientation.copy(camera.quaternion)
    projection.copy(camera.projectionMatrix)
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(clip.multiplyMatrices(projection, camera.matrixWorldInverse))
    updateDetails.forEach((update) => update(eye, view))
  }
}

function seaFan() {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const random = randomSequence(8230)
  function twig(x: number, y: number, z: number, a: number, length: number, level: number) {
    const bend = (random() - 0.5) * 0.48
    const radius = 0.006 + 0.0026 * level
    const first = points.length / 3
    const steps = level < 2 ? 1 : 2
    for (let k = 0; k <= steps; k++) {
      if (k > 0) {
        a += bend
        x += (length / steps) * Math.sin(a)
        y += (length / steps) * Math.cos(a)
        z += length * (random() - 0.5) * 0.32
      }
      const r = radius * (1 - ((level ? 0.24 : 0.72) * k) / steps)
      const light = (1.34 - level * 0.233) * (1 + k * 0.13)
      for (let j = 0; j < 4; j++) {
        const w = Math.cos((j * Math.PI) / 2) * r
        points.push(x + w * Math.cos(a), y - w * Math.sin(a), z + Math.sin((j * Math.PI) / 2) * r)
        colors.push(light, light * (0.61 + y * 0.8), light * (0.49 + y * 0.93))
        if (k) {
          const m = first + k * 4 + j,
            n = first + k * 4 + ((j + 1) % 4)
          indices.push(m - 4, m, n, m - 4, n, n - 4)
        }
      }
    }
    if (!level) return
    for (const sign of [-1, 1]) {
      twig(
        x,
        y,
        z,
        0.74 * a + sign * (0.29 + random() * 0.37),
        length * (0.6 + random() * 0.25),
        level - 1,
      )
    }
  }
  for (let i = -2; i <= 2; i++) twig(0, -0.016, 0, i * 0.55, 0.215 + 0.062 * random(), 4)
  const fan = new T.BufferGeometry()
  fan.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  fan.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  fan.setIndex(indices)
  fan.computeVertexNormals()
  return fan
}

const ledgeRocks = new Set(ledges.flatMap((site) => site.spurs))

function rockLife(scene: T.Group, uniforms: WaterUniforms, boulder: T.BufferGeometry) {
  const shape = seaStar()
  const random = randomSequence(701)
  const material = wetMaterial(uniforms, 'star')
  material.emissive.set(0x310f04)
  const stars = new T.InstancedMesh(shape, material, rocks.length * 3)
  const branches = wetMaterial(uniforms, 'fan')
  branches.emissive.set(0x310e04)
  const fans = new T.InstancedMesh(seaFan(), branches, rocks.length * 2)
  const stone = new T.Mesh(boulder)
  const probe = new T.Raycaster()
  const placement = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  let count = 0,
    colonies = 0
  const scatter = randomSequence(7304)
  for (const rock of rocks) {
    stone.position.set(rock.x, rock.y, rock.z)
    stone.rotation.y = rock.flipped ? Math.PI : 0
    stone.scale.set(rock.rx, rock.ry, rock.rz)
    stone.updateMatrixWorld()
    if (
      rock.y > -3 ||
      (rock.ry < 5 &&
        Math.hypot(rock.x, rock.z) > 128 &&
        scatter() > 0.18 &&
        !wrecks.some((s) => Math.hypot(s.x - rock.x, s.z - rock.z) < 30))
    )
      continue
    const ledge = ledgeRocks.has(rock)
    if (ledge && scatter() > 0.45) continue
    const side = Math.sign(-rock.x)
    for (let i = 0; i < (ledge ? 1 : 3); i++) {
      const across = 0.38 + random() * 0.41
      const along = random() * 0.84 - 0.42
      const [x, z] =
        rock === rocks[0]
          ? [
              [0.76, 0.08],
              [0.64, -0.26],
              [0.84, -0.2],
            ][i]
          : rock === rocks[1]
            ? [
                [0.54, 0.38],
                [0.3, 0.23],
                [0.71, 0.24],
              ][i]
            : [across, along]
      probe.ray.origin.set(
        rock.x + side * rock.rx * x,
        rock.y + rock.ry * 1.5,
        rock.z + rock.rz * z,
      )
      probe.ray.direction.set(0, -1, 0)
      const hit = probe.intersectObject(stone)[0]
      if (!hit?.face) continue
      const normal = hit.face.normal
        .clone()
        .applyQuaternion(stone.quaternion)
        .divide(stone.scale)
        .normalize()
      placement.position.copy(hit.point).addScaledVector(normal, 0.002)
      placement.quaternion.setFromUnitVectors(up, normal)
      placement.rotateY(random() * Math.PI)
      placement.scale.setScalar(0.12 + random() * 0.12)
      placement.updateMatrix()
      stars.setMatrixAt(count, placement.matrix)
      stars.setColorAt(count++, new T.Color(i === 0 ? 0xff5921 : 0xff993a))
    }
    for (let i = 0; i < (ledge ? 1 : 2); i++) {
      probe.ray.origin.set(
        rock.x + side * rock.rx * (0.18 + i * 0.48 + 0.1 * scatter()),
        rock.y + rock.ry * 1.5,
        rock.z + rock.rz * (0.56 - scatter() * 0.7),
      )
      const hit = probe.intersectObject(stone)[0]
      if (!hit?.face) continue
      const normal = hit.face.normal
        .clone()
        .applyQuaternion(stone.quaternion)
        .divide(stone.scale)
        .normalize()
      placement.position.copy(hit.point)
      placement.quaternion.setFromUnitVectors(up, normal.lerp(up, 0.66).normalize())
      placement.rotateY((scatter() - 0.5) * 2.4)
      placement.scale.setScalar(0.49 + scatter() * 0.9)
      placement.updateMatrix()
      fans.setMatrixAt(colonies, placement.matrix)
      fans.setColorAt(colonies++, new T.Color(i === 0 ? 0xff643e : 0xffac48))
    }
  }
  for (const [x, z] of [
    [37, -9],
    [57, 18],
    [85, 12],
    [101, -12],
    [-36, 197],
    [-219, 21],
    [-173, -3],
    [-13, -200],
    [-181, 82],
    [-174, 82],
    [-173, 75],
    [-168, 71],
    [88, -93],
    [76, -90],
    [-181, 65],
    [-10, -193],
    [-7, -199],
    [-8, 169],
    [-2, 163],
    [2, 159],
    [-86, -126],
    [-90, -133],
    [-95, -121],
    [66, 107],
    [-227, 21],
    [-101, 140],
    [-94, -45],
  ]) {
    for (let i = 0; i < 7; i++) {
      const u = x + scatter() * 3 - 1.5,
        v = z + scatter() * 2 - 1
      placement.position.set(u, floorAt(u, v) - 0.05, v)
      placement.rotation.set(0.35 * scatter(), 2.3 * scatter() - 1, 0.4 - scatter() * 0.8)
      placement.scale.setScalar(1.15 + scatter() * 1.9)
      placement.updateMatrix()
      fans.setMatrixAt(colonies, placement.matrix)
      fans.setColorAt(colonies++, new T.Color(i % 3 ? 0xfa7047 : 0xffb444))
    }
  }
  stars.count = count
  fans.count = colonies
  scene.add(stars, fans)
  return [nearby(stars, 18), nearby(fans, 11)]
}

function kelp(scene: T.Group, uniforms: WaterUniforms) {
  const random = randomSequence(817)
  type Patch = { points: number[]; colors: number[]; uv: number[]; indices: number[] }
  const patches = new Map<number, Patch>()
  const leaf = new T.Color()
  function clump(x: number, y: number, z: number, size: number) {
    if (nearWreck(x, z) || (x > 16 && z > -50 && z < 40)) return
    const tile = Math.floor(x / 9) * 100 + Math.floor(z / 9)
    let patch = patches.get(tile)
    if (!patch) {
      patch = { points: [], colors: [], uv: [], indices: [] }
      patches.set(tile, patch)
    }
    const { points, colors, uv, indices } = patch
    const blades = 5 + Math.floor(random() * 7)
    for (let i = 0; i < blades; i++) {
      const angle = i * 2.4 + random() * 0.4
      const dx = Math.cos(angle),
        dz = Math.sin(angle)
      const height = size * (0.55 + random() * 0.53)
      const reach = size * (0.13 + 0.37 * random())
      const width = Math.min(0.105, size * 0.062) * (0.43 + random() * 0.71)
      const segments = Math.ceil(5 + 5 * height)
      leaf.setHSL(0.105 + random() * 0.15, 0.59 + random() * 0.27, 0.085 + random() * 0.146)
      const phase = random() * 6.28
      for (let j = 0; j <= segments; j++) {
        const t = j / segments
        const theta = angle + 2 * t + 0.64 * Math.sin(t * 8 + phase)
        const curl = Math.sin(t * 10 + phase) * t * size * 0.044
        const w =
          width * Math.pow(Math.sin(Math.PI * t), 0.55) * (0.8 + 0.22 * Math.cos(t * 32 + phase))
        const offset = reach * Math.pow(t, 1.4)
        const u = x + dx * offset - dz * curl
        const v = z + dz * offset + dx * curl
        const h = height * t - 0.47 * reach * Math.pow(t, 5)
        const k = points.length / 3
        for (const side of [-1, 1]) {
          points.push(u - side * w * Math.sin(theta), y + h, v + side * w * Math.cos(theta))
          const shade = (0.24 + 1.14 * t) * (1 + side * 0.15)
          colors.push(leaf.r * shade, leaf.g * shade, leaf.b * shade)
          uv.push(side, h)
        }
        if (j > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
      }
    }
  }

  for (const r of rocks) {
    if (r.y > -3 || r.x > 16 || r.y < -19 || Math.hypot(r.x, r.z) > 135) continue
    for (let i = 0; i < (ledgeRocks.has(r) ? 1 : 6); i++) {
      const a = random() * 6.28
      const radius = 0.25 + random() * 0.69
      const x = r.x + r.rx * Math.cos(a) * radius
      const z = r.z + r.rz * Math.sin(a) * radius
      const y = r.y + r.ry * (Math.sqrt(1 - radius * radius) - 0.08)
      const height = Math.min(-y - 0.6, 0.55 + random() ** 2 * 2.5)
      if (height > 0.2) clump(x, y, z, height)
    }
  }
  for (let i = 0; i < 480; i++) {
    const x = (random() - 0.5) * 54,
      z = (random() - 0.5) * 54
    if (Math.abs(x) < 1.7 && z > -12 && z < 2) continue
    clump(x, floorAt(x, z) - 0.04, z, 0.17 + random() ** 3 * 1.3)
  }
  for (const [x, z, height] of [
    [-2.55, -3, 4.65],
    [3.1, -3.4, 3.85],
    [2.3, -5, 3.8],
    [-2.98, -6.1, 5.6],
    [-2.1, -2.6, 3.2],
    [1.94, -2.52, 2.65],
    [-1.65, -2.28, 1.32],
    [2.4, -2.1, 1.82],
  ]) {
    clump(x, floorAt(x, z) - 0.08, z, height)
  }
  for (let i = 0; i < 520; i++) {
    const cx = random() * 337 - 228,
      cz = random() * 403 - 207
    if (floorAt(cx, cz) < -19 || (cx > 10 && cz > -50 && cz < 40)) continue
    for (let j = 0; j < 6; j++) {
      const x = cx + random() * 7 - 3.5,
        z = cz + random() * 7 - 3.5
      clump(x, floorAt(x, z) - 0.1, z, 0.43 + random() ** 2 * 3.9)
    }
  }
  for (const [x, z] of [
    [-181, 84],
    [-175, 84],
    [-174, 80],
    [-169, 74],
    [-166, 71],
    [-175, 66],
    [-180, 62],
  ]) {
    for (let i = 0; i < 15; i++) {
      const u = x + random() * 2 - 1,
        v = z + random() * 2 - 1
      clump(u, floorAt(u, v) - 0.14, v, 1.6 + random() ** 2 * 4.4)
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = -39 - i * 4.2,
      z = -7 + 7 * Math.sin(i * 0.57)
    for (let j = 0; j < 15; j++) {
      const u = x + random() * 5 - 2.5,
        v = z + random() * 6 - 3
      const y = floorAt(u, v)
      clump(u, y - 0.06, v, Math.min(-y - 0.65, 0.45 + random() ** 2 * 4.9))
    }
  }
  const foliage = wetMaterial(uniforms, 'kelp')
  const beds = Array.from(patches.values(), ({ points, colors, uv, indices }) => {
    const fronds = new T.BufferGeometry()
    fronds.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    fronds.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    fronds.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    fronds.setIndex(indices)
    fronds.computeVertexNormals()
    fronds.computeBoundingSphere()
    fronds.boundingSphere!.radius += 1.5
    const bed = new T.Mesh(fronds, foliage)
    scene.add(bed)
    return bed
  })
  return (eye: T.Vector3) => {
    for (const bed of beds) bed.visible = bed.geometry.boundingSphere!.distanceToPoint(eye) < 22
  }
}

function shoalShape(
  marking: number,
  height: number,
  tail: number,
  fork: number,
  sail: number,
  back: number,
  side: number,
  belly: number,
  fins: number,
) {
  const body = new T.BufferGeometry()
  const palette = [back, side, belly, fins].map((tint) => new T.Color(tint).toArray())
  const outline = [
    [0.5, 0, 0],
    [0.449, height * 0.37, 0.034],
    [0.36, height * 0.72, 0.058],
    [0.16, height, 0.072],
    [-0.074, height * 0.86, 0.052],
    [-0.235, height * 0.51, 0.032],
    [-0.34, 0.026, 0.014],
    [-0.5, tail, 0.005],
  ]
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let i = 0; i < outline.length; i++) {
    const [x, h, w] = outline[i]
    for (let j = 0; j < 8; j++) {
      const angle = (j * Math.PI) / 4
      const y = Math.cos(angle)
      vertices.push(
        x + (i === outline.length - 1 ? fork * (1 - Math.abs(y)) : 0),
        y * h,
        Math.sin(angle) * w,
      )
      colors.push(...palette[i === outline.length - 1 ? 3 : y > 0.3 ? 0 : y < -0.3 ? 2 : 1])
      if (i > 0) {
        const a = i * 8 + j,
          b = i * 8 + ((j + 1) % 8)
        indices.push(a - 8, a, b, a - 8, b, b - 8)
      }
    }
  }
  for (const sign of [-1, 1]) {
    const root = sign > 0 ? 0.15 : -0.056
    const base = height * sign * (sign > 0 ? 0.95 : 0.78)
    const tip = base + sail * (sign > 0 ? 1 : -0.64)
    const i = vertices.length / 3
    vertices.push(
      root,
      base,
      0,
      root - 0.096,
      tip,
      0,
      root - 0.168,
      tip - 0.19 * sail * sign,
      0,
      root - 0.294,
      base * 0.71,
      0,
    )
    colors.push(...palette[0], ...palette[3], ...palette[3], ...palette[1])
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  for (const side of [-1, 1]) {
    const fin = vertices.length / 3
    vertices.push(
      0.257,
      -0.011,
      0.068 * side,
      0.11,
      -0.073,
      0.117 * side,
      0.143,
      -0.012,
      0.077 * side,
    )
    colors.push(...palette[1], ...palette[3], ...palette[1])
    indices.push(fin, fin + 1, fin + 2)
  }
  body.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  body.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  body.setIndex(indices)
  body.computeVertexNormals()
  body.setAttribute(
    'uv',
    new T.Float32BufferAttribute(new Float32Array((vertices.length / 3) * 2).fill(marking), 2),
  )
  const coarse: number[] = []
  const rings = [0, 2, 3, 5, 6, 7]
  for (let i = 1; i < rings.length; i++) {
    for (let j = 0; j < 8; j += 2) {
      const a = rings[i - 1] * 8,
        b = rings[i] * 8,
        k = (j + 2) % 8
      coarse.push(a + j, b + j, b + k, a + j, b + k, a + k)
    }
  }
  const distant = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(body.attributes))
    distant.setAttribute(name, attribute)
  distant.setIndex(coarse)
  return { near: body, far: distant }
}

function reefSchools(scene: T.Group, uniforms: WaterUniforms) {
  const salema = shoalShape(5, 0.17, 0.135, 0.095, 0.044, 0x637c75, 0xc4d3cd, 0xf0efdd, 0xdfbd38)
  const perch = shoalShape(6, 0.188, 0.134, 0.071, 0.08, 0x8b3b35, 0xf9814a, 0xfeb877, 0xd75538)
  const striped = shoalShape(2, 0.2, 0.12, 0.066, 0.077, 0xe3b242, 0xffda68, 0xeae4c9, 0xd78b27)
  const blue = shoalShape(4, 0.118, 0.132, 0.12, 0.047, 0x1867ab, 0x41beff, 0xc1e0d9, 0xf8d044)
  const material = wetMaterial(uniforms, 'fish'),
    pose = new T.Object3D()
  const random = randomSequence(719)
  const groups = ledges.flatMap((site) => {
    const coral = site.id === 'molasses',
      featured = site.id !== 'shelf'
    const crest = Math.max(...site.spurs.map((r) => r.y + r.ry))
    const schools = featured
      ? [coral ? striped : salema, coral ? blue : perch, perch]
      : [random() < 0.53 ? perch : salema]
    return schools.map((shape, j) => {
      const dense = shape === salema && featured
      const n = dense ? 182 : featured && !j ? 54 : 19 + Math.floor(random() * 19)
      const mesh = new T.InstancedMesh(shape.near, material, n)
      const level = coral
        ? [-12.4, -14, -15.63][j]
        : featured
          ? [-9.45, -11.65, -13.55][j]
          : Math.min(-2.4, crest + 0.7)
      mesh.position.set(site.x, level, site.z)
      mesh.rotation.y = coral ? Math.PI / 2 : 0
      mesh.boundingSphere = new T.Sphere(new T.Vector3(), 7.8)
      scene.add(mesh)
      const members = Array.from({ length: n }, () => {
        const lag = random() * 2 - 1,
          radius = Math.sqrt(random() * (1 - lag * lag)),
          a = random() * Math.PI * 2
        return {
          lag,
          side: radius * Math.sin(a),
          rise: radius * Math.cos(a),
          beat: random() * 6.28,
          size: (shape === salema ? 0.335 : 0.211) * (0.8 + 0.53 * random()),
        }
      })
      return {
        mesh,
        shape,
        members,
        dense,
        channel: featured && j > 0,
        coral,
        phase: random() * 6.28,
        pace: (j === 1 ? -0.19 : 0.193) * (0.85 + 0.31 * random()),
      }
    })
  })
  const update = (time: number, eye: T.Vector3) => {
    for (const { mesh, shape, members, dense, channel, coral, pace, phase } of groups) {
      const distance = eye.distanceToSquared(mesh.position)
      mesh.visible = distance < 29 ** 2
      if (!mesh.visible) continue
      mesh.geometry = distance < 13 ** 2 ? shape.near : shape.far
      const turn = phase + time * pace
      const spread = dense ? 0.64 + 0.14 * Math.sin(time * 0.61) : 2.32
      for (let i = 0; i < members.length; i++) {
        const { lag, side, rise, size, beat } = members[i]
        const a = turn - lag * spread + 0.046 * Math.sin(beat + time * 0.72)
        const sin = Math.sin(a),
          cos = Math.cos(a)
        const x = 4.76 + 0.68 * side,
          z = channel ? 0.83 + 0.44 * side : 1.47 + side * (0.79 + 0.19 * cos)
        const flutter = Math.sin(time * 1.23 + beat)
        const wave = dense ? 0.76 : 0.44
        const lift = wave * Math.sin(2 * a + phase) + rise * (dense ? 0.91 : 0.47) + 0.12 * flutter
        pose.position.set(x * sin, lift, (channel && !coral ? 1.57 : 0) - z * cos)
        const yaw = -Math.atan2(z * sin, x * cos) + (pace < 0 ? Math.PI : 0)
        const slope = (2 * wave * Math.cos(2 * a + phase)) / Math.hypot(x * cos, z * sin)
        pose.rotation.set(
          0.23 * cos + 0.11 * flutter,
          yaw + 0.06 * flutter,
          Math.sign(pace) * Math.atan(slope) + 0.083 * Math.cos(beat + time),
          'YZX',
        )
        pose.scale.setScalar(size)
        pose.updateMatrix()
        mesh.setMatrixAt(i, pose.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  return { update, schools: groups.map((g) => g.mesh) }
}

function shoals(scene: T.Group, uniforms: WaterUniforms) {
  const random = randomSequence(1740)
  const shoalShapes = [
    shoalShape(0, 0.122, 0.106, 0.1, 0.067, 0x375b76, 0x83abc0, 0xe2e7e9, 0xe19938),
    shoalShape(1, 0.088, 0.126, 0.13, 0.038, 0x186762, 0x8bb4be, 0xe7edf2, 0x485c70),
    shoalShape(2, 0.208, 0.122, 0.06, 0.083, 0xe3b242, 0xffda68, 0xeae4c9, 0xd78b27),
    shoalShape(3, 0.146, 0.084, 0.018, 0.042, 0x325633, 0x349577, 0xf2aa6a, 0xe27348),
    shoalShape(4, 0.077, 0.105, 0.125, 0.037, 0x175890, 0x499cbd, 0xe0e6d4, 0xffc437),
  ]
  const fish = new T.InstancedMesh(shoalShapes[0].near, wetMaterial(uniforms, 'fish'), 103)
  fish.boundingSphere = new T.Sphere(new T.Vector3(0, -5, 0), 11)
  const matrix = new T.Matrix4(),
    size = new T.Vector3()
  const school = Array.from({ length: fish.count }, (_, i) => ({
    phase:
      i < 88 ? Math.floor(i / 22) * 1.57 + (random() - 0.5) * 0.76 : 0.14 + (random() - 0.5) * 0.79,
    y: i < 88 ? -4.5 + (random() - 0.5) * 1.46 : -5.67 + 0.76 * (random() - 0.5),
    radius: i < 88 ? 6.6 + random() * 3.5 : 3.9 + 1.68 * random(),
    length: i < 88 ? 0.17 + 0.19 * random() : 0.25 + 0.18 * random(),
  }))
  const groups = Array.from({ length: 25 }, () => {
    const group = fish.clone()
    group.instanceMatrix = fish.instanceMatrix
    scene.add(group)
    return group
  })
  let lastX = Infinity,
    lastZ = Infinity
  return (time: number, eye: T.Vector3) => {
    const cx = Math.round(eye.x / 19),
      cz = Math.round(eye.z / 19)
    if (cx !== lastX || cz !== lastZ) {
      lastX = cx
      lastZ = cz
      let i = 0
      for (let x = cx - 2; x <= cx + 2; x++)
        for (let z = cz - 2; z <= cz + 2; z++) {
          const group = groups[i++]
          const rng = randomSequence(Math.imul(x, 73856093) ^ Math.imul(z, 19349663))
          const u = x * 19 + 8 * rng() - 4,
            v = z * 19 + 8 * rng() - 4
          const local = x === 0 && z === 0
          const scale = local ? 1 : 0.9 + rng() * 0.36
          const depth = Math.min(-floorAt(u, v) - 1.6, 4.3 + rng() * 3.9)
          group.position.set(local ? 0 : u, local ? 0 : 4.5 * scale - depth, local ? 0 : v)
          group.rotation.y = local ? 0 : rng() * 6.28
          group.scale.setScalar(scale)
          const species = Math.floor(rng() * shoalShapes.length)
          group.userData.species = species
          group.count =
            species === 2 || species === 3 ? 32 : local ? fish.count : Math.floor(54 + rng() * 45)
        }
    }
    for (const group of groups) {
      const { x, z } = group.position
      const distance = (eye.x - x) ** 2 + (eye.z - z) ** 2
      group.visible = eye.y > -24 && distance < 32 ** 2 && !(x > 10 && x < 130 && z > -56 && z < 46)
      const profile = shoalShapes[group.userData.species]
      group.geometry = distance < 18 ** 2 ? profile.near : profile.far
    }
    if (eye.y <= -24) return
    school.forEach((f, i) => {
      const a = f.phase + time * (i < 88 ? 0.053 : -0.125)
      const x = f.radius * Math.sin(a),
        z = -f.radius * Math.cos(a)
      const y = f.y + 0.28 * Math.sin(2 * a + i + 0.58 * time)
      matrix.makeRotationY(-a + (i < 88 ? 0 : Math.PI) + 0.062 * Math.sin(time * 10 + i))
      fish.setMatrixAt(i, matrix.scale(size.setScalar(f.length * 1.32)).setPosition(x, y, z))
    })
    fish.instanceMatrix.needsUpdate = true
  }
}

function sprats(scene: T.Group, uniforms: WaterUniforms) {
  const shape = shoalShape(0, 0.083, 0.095, 0.097, 0.037, 0x355464, 0x86a8b6, 0xd6e0e6, 0x80909a)
  shape.near.scale(1, 1, 0.63)
  const school = new T.InstancedMesh(shape.near, wetMaterial(uniforms, 'sprat'), 218)
  school.boundingSphere = new T.Sphere(new T.Vector3(), 5.3)
  school.position.set(0, -4.99, -8.7)
  const random = randomSequence(422)
  const shoal = Array.from({ length: school.count }, () => {
    const lag = random() * 2 - 1
    const radius = Math.sqrt(random() * (1 - lag * lag))
    const angle = random() * Math.PI * 2
    return {
      lag,
      side: radius * Math.cos(angle),
      rise: radius * Math.sin(angle),
      size: 0.177 + random() * 0.105,
      beat: random() * Math.PI * 2,
    }
  })
  const pose = new T.Object3D()
  scene.add(school)
  const shoals = [
    [-7, -16, -190],
    [-11, -29, -191],
    [-5, -41, -195],
    [-9, -54, -188],
    [-8, -68, -193],
    [-10, -79, -195],
    [-12, -90, -198],
    [-211, -71, 20],
    [-218, -18, 16],
    [-221, -40, 19],
    [-224, -88, 26],
    [79, -10, -93],
    [-94, -4, -129],
    [73, -16, 100],
    [-92, -3, 143],
    [-175, -5, 71],
    [-6, -57, -48],
    [-3, -23, -36],
    [-4, -41, -39],
    [-6, -8, -85],
    [-7, -11, -116],
    [-10, -10, -148],
    [-39, -4, -7],
    [-66, -5, -9],
    [-93, -4, -3],
    [-121, -5, -10],
    [0, -4, 33],
    [4, -6, 59],
    [-3, -7, 86],
    [3, -9, 114],
    [4, -12, 142],
    [41, -74, 190],
    [-163, -7, 10],
    [-172, -3, -19],
    [-8, -8, -192],
    [2, -8, 165],
    [-36, -10, 197],
    [-96, -10, -47],
    [80, -14, -6],
    [85, -9, 15],
    [62, -17, -24],
    [61, -9, -25],
    [-66, -3, 119],
    [-9, -10, -46],
    [38, -8, -6],
    [59, -9, 19],
    [105, -8, -9],
  ].map(([x, y, z]) => {
    const fish = school.clone()
    fish.instanceMatrix = school.instanceMatrix
    fish.position.set(x, y, z)
    fish.rotation.y = random() * Math.PI * 2
    fish.scale.setScalar(0.73 + random() * 0.55)
    fish.count = Math.floor((0.37 + random() * 0.63) * school.count)
    scene.add(fish)
    return fish
  })
  const passing = driftingGroups(scene, school, false)
  const resident = [school, ...shoals]
  const schools = [...resident, ...passing.groups]
  function update(time: number, eye: T.Vector3) {
    passing.update(eye)
    for (const fish of resident) fish.visible = fish.position.distanceToSquared(eye) < 36 ** 2
    for (const fish of schools) {
      if (!fish.visible) continue
      const distance = fish.position.distanceToSquared(eye)
      fish.geometry = distance < 11 ** 2 ? shape.near : shape.far
    }
    if (!schools.some((s) => s.visible)) return
    const centre = time * 0.31 + 0.17
    const stretch = 0.67 + 0.18 * Math.sin(time * 0.82)
    shoal.forEach((f, i) => {
      const a = centre - f.lag * stretch + 0.018 * Math.sin(f.beat + time * 2.6)
      const sin = Math.sin(a),
        cos = Math.cos(a)
      const height = 0.46 * Math.sin(3 * a + 0.38 * time) + (0.53 * f.rise) / stretch
      const bank = 0.62 * Math.sin(4 * a + time * 0.44) + 0.15 * Math.sin(f.beat + time)
      const r = f.side * 0.81
      pose.position.set((3.12 + r) * sin, height, -(1.84 + r) * cos)
      pose.rotation.set(
        bank,
        -Math.atan2(1.84 * sin, 3.12 * cos),
        0.36 * Math.cos(3 * a + 0.38 * time),
        'YZX',
      )
      pose.scale.setScalar(f.size)
      pose.updateMatrix()
      school.setMatrixAt(i, pose.matrix)
    })
    school.instanceMatrix.needsUpdate = true
  }
  return { schools, update, shape, material: school.material }
}

function plankton(scene: T.Group, water: WaterUniforms) {
  const random = randomSequence(1008)
  const geometry = new T.BufferGeometry()
  const base = 3200
  const xyz = new T.Float32BufferAttribute(new Float32Array(base * 3 * 3), 3)
  for (let i = 0; i < xyz.array.length; i++) xyz.array[i] = (random() - 0.5) * 16
  geometry.setAttribute('position', xyz)
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        displacement: water.displacement,
        daylightLevel: water.daylightLevel,
        headlight: water.headlight,
        turbidity: water.turbidity,
        waterTint: water.waterTint,
      },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform vec3 displacement;
      uniform float turbidity, daylightLevel;
      uniform vec4 headlight;
      varying float alpha;
      void main() {
        vec3 offset = mod(position + displacement - cameraPosition + 8., 16.) - 8.;
        vec4 view = viewMatrix * vec4(cameraPosition + offset, 1.);
        float d = length(offset);
        gl_Position = projectionMatrix * view;
        float seed = fract(float(gl_VertexID) * .618);
        float extra = smoothstep(.0,.32,float(gl_VertexID)/${base}. - 1.);
        gl_PointSize = clamp((3.5 + 7. * seed) * (1.-.29*extra) / d, 1., 8.);
        alpha = (1. - smoothstep(-.18, .0, cameraPosition.y + offset.y)) * (.13 + .52 * seed) * (1. - smoothstep(2., 8., d)) * smoothstep(.12,.7,d);
        if (gl_VertexID >= ${base}) {
          float level = (float(gl_VertexID)-${base}.) / ${2 * base}.;
          alpha *= .61*smoothstep(level,level+.12,turbidity);
        }
        float beam = headlight.w * smoothstep(.78,.99,dot(offset/max(.001,d),headlight.xyz));
        alpha *= exp(-.24*turbidity*d)*max(daylightLevel,beam*(.62+.55*seed));
      }`,
      fragmentShader: `
      uniform vec4 waterTint;
      varying float alpha;
      void main() {
        float r = length(gl_PointCoord - vec2(.5));
        vec3 color = mix(vec3(.67,.94,1.),.28+4.4*waterTint.rgb,waterTint.a);
        gl_FragColor = vec4(color,alpha * (1. - smoothstep(.0,.5,r)));
      }`,
    }),
  )
  points.frustumCulled = false
  scene.add(points)
  return () => geometry.setDrawRange(0, base + Math.ceil(2 * base * water.turbidity.value))
}

export function createOcean(scene: T.Scene, hull: T.Vector3) {
  scene.background = new T.Color(0x12627b)
  const fog = new T.FogExp2(0x074269, 0.105)
  scene.fog = fog
  const sun = new T.DirectionalLight(0xd4fbfb, 2.12)
  sun.position.set(-0.48, 0.77, -0.42)
  scene.add(sun, new T.HemisphereLight(0x89dffb, 0x213853, 1.48))
  function texture(name: string) {
    const tile = new T.TextureLoader().load('/' + name + '.webp')
    tile.wrapS = tile.wrapT = T.RepeatWrapping
    return tile
  }
  const light = new Uint8Array(cover.length * 2)
  for (let k = 0; k < cover.length; k++) {
    light[k * 2] = Math.round(255 * cover[k])
    const x = headland.x + (k % columns) * headland.step
    const z = headland.z + Math.floor(k / columns) * headland.step
    for (const [a, b, r] of skylights) {
      if (Math.abs(x - a) > r * 1.56 || Math.abs(z - b) > r * 1.56) continue
      const beam = 1 - T.MathUtils.smoothstep(Math.hypot(x - a, z - b), r * 0.54, r * 1.56)
      light[k * 2 + 1] = Math.min(255, light[k * 2 + 1] + Math.round(255 * beam))
    }
  }
  const overhang = new T.DataTexture(light, columns, rows, T.RGFormat)
  overhang.minFilter = overhang.magFilter = T.LinearFilter
  overhang.needsUpdate = true
  const column = new WaterColumn()
  const motes = new T.Vector3()
  const uniforms = {
    waveScale,
    hdr: { value: false },
    sunlight: { value: 1 },
    daylightLevel: { value: 1 },
    rayStrength: { value: 1 },
    headlight: { value: new T.Vector4(0, 0, 0, 0) },
    warmth: { value: 0 },
    silt: { value: new T.Vector4() },
    whaleShade: { value: 0 },
    ink: { value: new T.Vector4(0, 0, 0, -1) },
    waterTint: { value: column.tint },
    extinction: { value: column.extinction },
    turbidity: { value: 0 },
    displacement: { value: motes },
    overhang: { value: overhang },
    cave: { value: 0 },
    stone: { value: texture('cliff_side') },
    grains: { value: texture('gravelly_sand') },
    hull: { value: hull },
    swell: { value: waterTexture() },
    clock: { value: 0 },
    drift: { value: new T.Vector3() },
  }
  const updateSurface = waterSurface(scene, uniforms)
  const submerged = new T.Group()
  scene.add(submerged)
  const updateReef = reef(submerged, uniforms)
  const grotto = createGrotto(
    submerged,
    wetMaterial(uniforms, 'rock'),
    wetMaterial(uniforms, 'fan'),
  )
  const updateKelp = kelp(submerged, uniforms)
  const swim = shoals(submerged, uniforms)
  const school = sprats(submerged, uniforms)
  const residents = reefSchools(submerged, uniforms)
  const silver = silverSchool(submerged, school.shape, school.material)
  const sparks = sparkPassage(submerged)
  const deep = deepWater(submerged, uniforms.clock, uniforms.swell)
  const updatePlankton = plankton(submerged, uniforms)
  const localFog = new T.Color()
  const caveFog = new T.Color(0x03181e)
  function update(time: number, camera: T.PerspectiveCamera, speed: number) {
    if (time < uniforms.clock.value) motes.setScalar(0)
    const dt = Math.max(0, Math.min(0.25, time - uniforms.clock.value))
    sun.intensity = 2.12 * uniforms.sunlight.value
    uniforms.clock.value = time
    const eye = camera.position
    column.sample(eye.x, eye.y, eye.z)
    uniforms.turbidity.value = column.turbidity
    uniforms.daylightLevel.value = column.daylight
    uniforms.rayStrength.value = column.rays
    uniforms.cave.value = column.cave
    const immersion = 1 - T.MathUtils.smoothstep(eye.y, -0.75, 0.1)
    localFog.setRGB(column.tint.x, column.tint.y, column.tint.z).multiplyScalar(0.61)
    fog.color
      .set(0x074269)
      .lerp(localFog, column.tint.w * immersion)
      .lerp(caveFog, column.cave)
      .multiplyScalar(column.daylight)
    fog.density = 0.62 * column.extinction.y * immersion
    updateSurface(camera)
    submerged.visible = camera.position.y < 0.8
    if (!submerged.visible) return
    swim(time, camera.position)
    school.update(time, camera.position)
    residents.update(time, camera.position)
    silver.update(time, eye)
    sparks(time, eye)
    deep(eye)
    updatePlankton()
    updateReef(camera)
    grotto(time, eye)
    updateKelp(eye)
    const flow = flowAt(eye.x, eye.y, eye.z, time, speed, uniforms.drift.value)
    motes.addScaledVector(flow, dt)
    motes.y -= 0.014 * dt
  }
  return {
    uniforms,
    column,
    update,
    submerged,
    sprats: school,
    schools: [...school.schools, ...residents.schools, silver.fish],
  }
}
