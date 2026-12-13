import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { createGrotto } from './grotto'
import { createSurface, daylight } from './surface'
import { waveShader } from './waves'
import { flowAt } from './physics'
import { speciesIds, type Species } from './wildlife'
import { columns, cover, floorAt, headland, heightAt, nearWreck, rows, randomSequence, rockRadius, rocks, shelter, skylights, wrecks } from './terrain'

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
    phase: Math.floor(random() * size * 2),
  }))
  // All frequencies are integral. A single period replaces millions of
  // trigonometric evaluations when the dive starts.
  const period = Float32Array.from({ length: size * 2 }, (_, i) => Math.sin(i * Math.PI / size))
  for (let row = 0; row < size * 2; row++) {
    for (let col = 0; col < size * 2; col++) {
      const x = col / 2
      const y = row / 2
      let u = x, v = y, height = 0
      for (const wave of waves) {
        const phase = col * wave.x + row * wave.y + wave.phase
        const slope = period[phase & 511] * 0.36
        u += wave.x * slope
        v += wave.y * slope
        height += period[(phase + 128) & 511]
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
        // Smooth one-dimensional wave interference for the light shafts.
        data[k + 3] = T.MathUtils.clamp(103 + 57 * period[(col * 9 + row) & 511]
          + 48 * period[(col * 24 - row) & 511] + 42 * period[(col * 43 + row * 2) & 511]
          + 27 * period[(col * 77 - row * 3) & 511], 0, 255)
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

// Project sunbeams to an angular coordinate around the refracted sun. Both
// the seafloor and the water dome see the same shafts, with no ray-march.
const water = /* glsl */ `
  uniform sampler2D swell, overhang;
  uniform float clock;
  uniform vec3 hull;
  uniform float cave;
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
    float beam = 0.;
    ${skylights.map(([x,z,r]) => `beam += 1.-smoothstep(${r*.54},${r*1.56},length(q-vec2(${x}.,${z}.)));`).join('\n')}
    return min(1.,beam);
  }
  // Integrate the visible chord through a shaft of sunlit water. The
  // opaque fragment caps the chord, so no light leaks through a pillar.
  float shaft(vec3 ray, float distance, vec2 hole, float radius) {
    vec2 u = ray.xz + ray.y*vec2(.24,.16);
    vec2 q = cameraPosition.xz + cameraPosition.y*vec2(.24,.16) - hole;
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
    // Broaden the penumbra down the water column. Two displaced samples
    // keep particles of light moving without making solid vertical bars.
    vec2 stria = .075*(q + u*mid)+clock*.005;
    float s = texture2D(swell,stria,2.).r + texture2D(swell,stria.yx*1.7-clock*.009,2.).r;
    float y = cameraPosition.y + mid*ray.y;
    return (hi-lo)*exp(.136*y-.075*mid-2.58*edge)*(.33+.27*s*s);
  }
  vec3 shafts(vec3 ray, float d) {
    if (cave < .001) return vec3(0.);
    float glow = 0.;
    ${skylights.map(([x,z,r]) => `glow += shaft(ray,d,vec2(${x}.,${z}.),${r});`).join('\n')}
    return glow*vec3(.042,.174,.18)*cave;
  }
  vec3 scatter(vec3 ray) {
    float up = smoothstep(-.54, .62, ray.y + .022 * (cameraPosition.y + 6.));
    float incidence = clamp(dot(ray, skylight), 0., 1.);
    vec3 deep = mix(vec3(.001, .006, .023), vec3(.002, .092, .183), up);
    vec3 haze = deep + vec3(.005, .29, .27) * pow(up, 4.);
    // The bright zone at the surface opens out into the cooler water below.
    vec2 shaft = ray.xz - ray.y * skylight.xz / skylight.y;
    float bearing = shaft.x * inversesqrt(dot(shaft, shaft) + .002);
    vec2 uv = vec2(bearing * .30 + dot(projectSun(cameraPosition), vec2(.018, .008)), clock * .019);
    float rays = texture2D(swell, uv, 1.7).a;
    float bloom = pow(incidence, 7.);
    float transmission = smoothstep(-.57, .54, ray.y) * (.2 + .8 * incidence);
    haze += vec3(.11, .45, .38) * bloom;
    haze += vec3(.057,.176,.151) * rays * rays * transmission;
    // Warm suspended matter near the surface gives way to blue-green
    // absorption. The deeper cuts in the chart have little direct sunlight.
    haze *= mix(vec3(.18,.35,.53),vec3(1.),smoothstep(-33.,-4.,cameraPosition.y));
    haze *= mix(vec3(.018,.051,.106),vec3(1.),smoothstep(-93.,-26.,cameraPosition.y));
    if (cave < .001) return haze;
    vec3 cavern = mix(vec3(.001,.005,.014), vec3(.003,.067,.104), up);
    return mix(haze, cavern, cave*(1.-.72*daylightAt(cameraPosition)));
  }
`

function waterSurface(scene: T.Scene, uniforms: WaterUniforms) {
  const surface = createSurface(scene, uniforms)
  const portDepth = { value: 0 }
  // A camera-centred dome lets the ripples meet the distant haze without a
  // hard horizon, even on an ascent just below the air/water interface.
  const dome = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({
    uniforms: { ...surface.uniforms, portDepth }, side: T.BackSide, depthWrite: false,
    vertexShader: waveShader + `
      uniform float clock;
      uniform float portDepth;
      varying vec3 direction;
      varying float portHeight;
      void main() {
        direction = position;
        vec3 wave = waves(cameraPosition.xz, clock);
        // Perspective-correct signed distance at the glass, before any
        // ray hits the displaced grid. No sky bleed through a rising wave.
        float forward = -(mat3(viewMatrix) * position).z;
        portHeight = forward * (cameraPosition.y - wave.x)
                   + portDepth * (position.y - dot(position.xz, wave.yz));
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader: water + daylight + `
      varying float portHeight;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        vec3 color = scatter(ray);
        // Downward rays see the water column through the transparent
        // wave grid. Sampling the sky here stretches its horizon into bands.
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
          vec3 surface = mix(vec3(.001,.094,.167), vec3(.029,.565,.585), slope);
          surface += vec3(.35,.61,.61) * skylightWindow * (.33 + slope * .84);
          surface += vec3(.82,1.,.92) * pow(facing, 31.) * (.12 + glint * 2.1 + ripples.y);
          color = mix(color, surface, (1.-smoothstep(-2.6,-1.25,cameraPosition.y)) * exp(-max(d,0.) * .076));
        }
        gl_FragColor = vec4(color + shafts(ray,38.), 1.);
        #include <colorspace_fragment>
      }`,
  }))
  dome.frustumCulled = false
  dome.renderOrder = 2
  scene.add(dome)
  return (camera: T.PerspectiveCamera) => {
    surface.mesh.visible = camera.position.y > -2.6
    portDepth.value = camera.near
  }
}

export type WaterUniforms = {
  swell: { value: T.Texture }
  overhang: { value: T.Texture }
  clock: { value: number }
  drift: { value: T.Vector3 }
  hull: { value: T.Vector3 }
  cave: { value: number }
  stone: { value: T.Texture }
  grains: { value: T.Texture }
}

export function wetMaterial(uniforms: WaterUniforms, kind: 'airframe' | 'wreck' | 'sand' | 'rock' | 'kelp' | 'fish' | 'star' | 'fan' | 'sprat' | Species) {
  const animal = speciesIds.some(id => id === kind)
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: animal || kind === 'airframe' || kind === 'wreck' || kind === 'kelp' || kind === 'fish' ? T.DoubleSide : T.FrontSide,
  })
  material.customProgramCacheKey = () => kind
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `
      uniform float clock;
      uniform vec3 drift;
      varying vec3 world;
      varying vec2 localDetail;
      varying vec3 skinPoint;
    ` + shader.vertexShader.replace('#include <project_vertex>', `
      ${kind === 'kelp' ? `
        float phase = position.x * .7 + position.z * .46 + clock * .83;
        transformed.xz += uv.y * (vec2(.115 * sin(phase), .075 * cos(phase * 1.4)) + drift.xz * .49);
        localDetail = uv;
      ` : ''}
      ${kind === 'fish' || kind === 'sprat' ? `
        localDetail = position.xy;
        skinPoint = vec3(uv, 0.);
        float beat = clock * 11. + float(gl_InstanceID) + position.x * 5.;
        transformed.z += .11 * smoothstep(.0, .5, -position.x) * sin(beat);
      ` : ''}
      ${animal ? 'skinPoint = position;' : ''}
      ${kind === 'orca' || kind === 'dolphin' ? `
        float stroke = sin(clock * ${kind === 'orca' ? '2.45' : '4.1'} + position.x * 2.4);
        transformed.y += .27 * smoothstep(.04, 1.34, -position.x) * stroke;
      ` : ''}
      ${kind === 'hammerhead' || kind === 'tuna' ? `
        float beat = sin(clock * ${kind === 'tuna' ? '7.4' : '3.2'} + position.x * 2.3);
        transformed.z += .28 * smoothstep(.07, 1.32, -position.x) * beat;
      ` : ''}
      ${kind === 'sunfish' ? `
        transformed.z += .24 * smoothstep(.43,1.35,abs(position.y)) * sin(3.*clock + 2.*position.x);
        transformed.z += .06 * smoothstep(.48,.76,-position.x) * cos(2.*clock);
      ` : ''}
      ${kind === 'oarfish' ? `
        transformed.z += .11*sin(clock*1.52+position.x*1.86);
        transformed.z += .067*sin(clock*6.3+position.x*9.)*smoothstep(.0,.08,position.y-.2*sqrt(clamp((position.x+2.7)/5.,0.,1.)));
      ` : ''}
      ${kind === 'shark' ? `
        float bend = smoothstep(-.9,4.6,-position.x);
        transformed.z += bend * sin(clock * 2.28 + position.x * .82);
        transformed.x += .17 * bend * bend;
      ` : ''}
      ${kind === 'manta' ? `
        float span = max(0.,abs(position.z)-.41);
        float beat = sin(2.21*clock-.72*span+position.x*.42);
        transformed.y += .29*span*span*beat;
        transformed.z *= 1.-.071*span*beat*beat;
        transformed.y += .19*smoothstep(1.,3.,-position.x)*cos(1.6*clock+position.x);
      ` : ''}
      ${kind === 'turtle' ? `
        float stroke = sin(2.91*clock-2.2*abs(position.z));
        float tip = smoothstep(.4,1.24,abs(position.z));
        transformed.y += tip*.49*stroke;
        transformed.x += tip*.18*cos(2.91*clock);
      ` : ''}
      ${kind === 'squid' ? `
        float curl = smoothstep(.89,4.8,position.x);
        transformed.yz += curl*vec2(.32*sin(2.*clock+position.x*2.+position.z),.48*cos(1.4*clock+position.x));
        transformed.yz *= 1.+.074*sin(3.*clock+position.x)*smoothstep(.0,1.,-position.x);
      ` : ''}
      #include <project_vertex>
      ${kind === 'fish' ? `
        // The school parts around the camera. Move whole instances so
        // a close pass cannot stretch the head away from the tail.
        vec3 centre = (modelViewMatrix * instanceMatrix[3]).xyz;
        float gap = length(centre);
        mvPosition.xyz += centre * (1. - smoothstep(.25,2.3,gap)) / max(.01,gap);
        gl_Position = projectionMatrix * mvPosition;
      ` : ''}
      world = (vec4(mvPosition.xyz, 1.) * viewMatrix).xyz + cameraPosition;
    `)
    shader.fragmentShader = water + 'uniform sampler2D stone, grains;\nvarying vec3 world; varying vec2 localDetail; varying vec3 skinPoint;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        ${kind === 'orca' ? `
          float eyePatch = length((skinPoint.xy-vec2(.657,.086))*vec2(7.8,17.));
          float saddle = length((skinPoint.xy-vec2(-.44,.171))*vec2(5.,13.));
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.89,.93,.89),1.-smoothstep(.93,1.,eyePatch));
          diffuseColor.rgb += vec3(.22,.25,.26)*(1.-smoothstep(.7,1.25,saddle));
        ` : ''}
        ${kind === 'tuna' || kind === 'hammerhead' ? `
          diffuseColor.rgb += vec3(.34,.37,.37)*exp(-90.*skinPoint.y*skinPoint.y)
            * (1.-smoothstep(.29,.62,skinPoint.x));
        ` : ''}
        ${kind === 'sunfish' || kind === 'oarfish' ? `
          vec3 mottles = texture2D(swell,skinPoint.xy*.44).rgb;
          diffuseColor.rgb *= .61+.74*mottles.r+.38*mottles.b;
        ` : ''}
        ${kind === 'shark' ? `
          vec2 tile = vec2(skinPoint.x,skinPoint.y+.52*abs(skinPoint.z))*4.8;
          tile.x += .24*sin(tile.y*.54);
          float spot = 1.-smoothstep(.099,.17,length(fract(tile)-.5));
          float bar = smoothstep(.463,.499,abs(fract(tile.x*.25)-.5));
          if (vColor.b > .06 && vColor.b < .25 && skinPoint.y > -.31)
            diffuseColor.rgb += vec3(.77,.84,.79)*(spot+.21*bar);
        ` : ''}
        ${kind === 'turtle' ? `
          vec2 scute=skinPoint.xz*vec2(4.5,5.3);
          scute.x+=.5*mod(floor(scute.y+.5),2.);
          vec2 cell=abs(fract(scute+.5)-.5);
          float edge=max(cell.x,.55*cell.x+.92*cell.y);
          if(skinPoint.y>.09 && skinPoint.x<.6 && abs(skinPoint.z)<.47)
            diffuseColor.rgb+=vec3(.39,.28,.084)*smoothstep(.44,.51,edge);
        ` : ''}
        ${kind === 'manta' ? `
          float w=abs(skinPoint.z);
          if(skinPoint.y>.01 && w>.3 && w<1.37)
            diffuseColor.rgb += vec3(.32,.39,.42)*smoothstep(.38,.47,skinPoint.x+.24*w)
              *(1.-smoothstep(.51,.66,skinPoint.x+.24*w));
        ` : ''}
        vec2 coord = world.xz + world.y * vec2(.78,.42);
        vec2 uvWave = projectSun(world) * .124;
        float broad = texture2D(swell, coord * .063).r;
        float caustic = texture2D(swell, uvWave + clock * vec2(.015, .005)).b;
        caustic *= texture2D(swell, uvWave.yx * 1.18 - clock * .013).b + .54;
        float surfaceLight = smoothstep(-20.,-3.,world.y);
        diffuseColor.rgb *= mix(.68,.54 + caustic * 1.78,surfaceLight) * (.68 + .6 * broad);
        ${kind === 'sand' ? `
          vec3 seabed = texture2D(grains,world.xz*.26).rgb;
          float grain = seabed.g;
          float eddy = texture2D(swell, world.xz * .109).r;
          float ridges = sin(28. * world.z + 11. * world.x + 11. * broad + 2.5 * eddy);
          vec3 sand = .15 + 2.65 * seabed * seabed;
          diffuseColor.rgb *= sand * (.73 + .27 * grain + eddy * .24 + .095 * smoothstep(.16,.72,broad) * ridges);
          // Current-scoured banks expose bedding where sand cannot stay.
          vec3 slope = abs(normalize(vNormal * mat3(viewMatrix)));
          float exposed = 1.-smoothstep(.59,.92,slope.y+.14*(eddy-.5));
          if (exposed > .0) {
            vec2 q = vec2(0.,world.y*.29+.08*broad);
            vec3 strata = mix(texture2D(stone,q+vec2(world.x*.19,0.)).rgb,
                              texture2D(stone,q+vec2(world.z*.19,0.)).rgb,
                              slope.x/(slope.x+slope.z+.001));
            diffuseColor.rgb = mix(diffuseColor.rgb,vColor.rgb*(.08+2.1*strata*strata),exposed);
          }
        ` : ''}
        ${kind === 'wreck' || kind === 'airframe' ? `
          vec2 plate = world.xy + world.z*vec2(.63,.74);
          float scale = texture2D(swell,plate*.18).r;
          float pits = texture2D(swell,plate*1.35).r;
          float paint = smoothstep(.014,.1,vColor.g);
          float rust = paint*smoothstep(.42,.71,.47*scale+.24*pits+.29*broad);
          float streak = texture2D(swell,plate*vec2(2.,.25)).r;
          vec3 oxide = ${kind === 'airframe'
            ? 'mix(vec3(.05,.072,.067),vec3(.39,.42,.34),pits)'
            : 'mix(vec3(.094,.026,.008),vec3(.53,.151,.034),pits)'};
          diffuseColor.rgb = mix(diffuseColor.rgb,oxide,rust*(.68+.31*streak));
          diffuseColor.rgb *= .56+.74*streak+.59*texture2D(swell,plate*.87).g;
          float seam = smoothstep(.465,.5,abs(fract(world.y*1.5)-.5));
          diffuseColor.rgb *= 1.-.38*seam;
          diffuseColor.rgb = mix(vec3(.008,.019,.018),diffuseColor.rgb,.22+.78*paint);
        ` : ''}
        ${kind === 'rock' ? `
          // Triplanar projection keeps strata continuous across ceilings,
          // cliffs and boulders. Weight with the unperturbed world normal.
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
        ` : ''}
        ${kind === 'fish' ? `
          float eye = length(localDetail - vec2(.361,.023));
          float edge = max(fwidth(eye), .003);
          float stripe = 1. - smoothstep(.001, .008 + edge, abs(localDetail.y - .01));
          float bands = sin(localDetail.x*36.+localDetail.y*4.);
          float pattern = skinPoint.x;
          if (pattern < .5) diffuseColor.rgb += stripe * vec3(.32,.44,.37) * (1. - smoothstep(.25,.30,localDetail.x));
          else if (pattern < 1.5) diffuseColor.rgb *= 1.-.71*smoothstep(.24,.66,bands)*smoothstep(-.02,.04,localDetail.y);
          else if (pattern < 2.5) diffuseColor.rgb *= 1.-.86*smoothstep(.25,.55,bands);
          else if (pattern < 3.5) diffuseColor.rgb += vec3(.21,.39,.48)*smoothstep(.3,.8,sin(localDetail.y*89.));
          else diffuseColor.rgb += vec3(.56,.35,.025)*stripe;

          diffuseColor.rgb = mix(vec3(.92,.68,.21), diffuseColor.rgb, smoothstep(.026, .026 + edge, eye));
          diffuseColor.rgb *= smoothstep(.013, .013 + edge, eye);
        ` : ''}
        ${kind === 'kelp' ? `
          float midrib = 1. - smoothstep(.015,.085,abs(localDetail.x));
          float ribs = sin(localDetail.y * 145. - abs(localDetail.x) * 4.);
          float spots = texture2D(swell, localDetail * vec2(.19, .68)).r;
          diffuseColor.rgb *= .57 + .88 * spots + .60 * midrib + .10 * ribs;
          diffuseColor.rgb += vec3(.045,.034,.006) * midrib;
        ` : ''}
      `)
      .replace('#include <opaque_fragment>', `
        // A soft projected hull shadow helps judge the last few centimetres
        // of a landing. It disperses as the vehicle leaves the bottom.
        ${kind === 'sprat' ? `
          // The silver flanks flash together as the school banks.
          vec3 bisector = normalize(mat3(viewMatrix) * sun + normalize(vViewPosition));
          float glint = pow(max(0., dot(normal, bisector)), 21.);
          outgoingLight += vec3(.65,.96,1.) * (.095 + 2.35 * glint);
        ` : ''}
        float gap = max(0., hull.y - world.y);
        vec2 offset = projectSun(world - hull) / (.19 + .18 * gap);
        outgoingLight *= 1. - .62 * exp(-dot(offset, offset) - 1.6 * gap);
        ${kind === 'wreck' || kind === 'airframe' ? `
          outgoingLight += diffuseColor.rgb*vec3(.38,.36,.28);
        ` : ''}
        // Ambient sunlight is almost gone at the foot of the rift. Keep
        // the vehicle lamp independent of the depth of the water column.
        float shade = shadeAt(world);
        float nearField = 1.-smoothstep(1.7,7.5,distance(hull,world));
        outgoingLight *= mix(vec3(.24,.49,.63),vec3(1.),max(surfaceLight,nearField));
        float twilight = smoothstep(27.,93.,-world.y);
        outgoingLight *= mix(vec3(1.),vec3(.025,.066,.105),twilight);
        #if NUM_SPOT_LIGHTS > 0
          vec3 toLamp = spotLights[0].position + vViewPosition;
          float dLamp = max(.1,length(toLamp));
          float cone = smoothstep(spotLights[0].coneCos,spotLights[0].penumbraCos,dot(toLamp/dLamp,spotLights[0].direction));
          outgoingLight += twilight * diffuseColor.rgb * spotLights[0].color * cone
            * (.15+.85*max(0.,dot(normal,toLamp/dLamp))) / (3.+dLamp*dLamp);
        #endif
        if (shade > .0) {
          float beam = daylightAt(world);
          float lamp = 1.-smoothstep(.7,5.,distance(hull,world));
          outgoingLight *= mix(vec3(1.),vec3(.22,.39,.51),shade*(1.-max(beam,.81*lamp)));
          outgoingLight += shade * (.32+caustic) * (beam*vec3(.12,.44,.36)+vec3(.005,.016,.022));
        }
        float dist = length(world - cameraPosition);
        vec3 transmittance = exp(-dist * vec3(.254,.135,.115));
        outgoingLight = outgoingLight * transmittance + (1. - transmittance) * scatter((world - cameraPosition) / max(.001, dist));
        outgoingLight += shafts((world-cameraPosition)/dist,dist);
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>', '')
  }
  return material
}

// Repack static instances only after travelling two metres. Keeping the
// original transform table lets us leave distant seabed detail off the GPU.
function nearby(mesh: T.InstancedMesh, radius: number) {
  const origin = new T.Vector3(Infinity, Infinity, Infinity)
  const source = mesh.instanceMatrix.array.slice(0, mesh.count * 16)
  const colors = mesh.instanceColor?.array.slice()
  mesh.frustumCulled = false
  return (eye: T.Vector3) => {
    if (eye.distanceToSquared(origin) < 4) return
    origin.copy(eye)
    let count = 0
    for (let i = 0; i < source.length; i += 16) {
      const dx = source[i + 12] - eye.x, dz = source[i + 14] - eye.z
      if (dx * dx + dz * dz > radius * radius) continue
      mesh.instanceMatrix.array.set(source.subarray(i, i + 16), count * 16)
      if (colors && mesh.instanceColor) {
        const j = i / 16 * 3
        mesh.instanceColor.array.set(colors.subarray(j, j + 3), count * 3)
      }
      count++
    }
    mesh.count = count
    mesh.visible = count > 0
    if (count) {
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,count*16)
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges()
        mesh.instanceColor.addUpdateRange(0,count*3)
        mesh.instanceColor.needsUpdate = true
      }
    }
  }
}

function reef(scene: T.Group, uniforms: WaterUniforms) {
  const random = randomSequence(191)
  const sand = wetMaterial(uniforms,'sand')
  const tiles = new Map<number,T.Mesh>()
  // Subdivide the shelf so the extended tether does not force the whole
  // seabed through the vertex shader. Bake wreck and reef shadows once.
  function buildTile(x0: number,z0: number) {
    const floor = new T.PlaneGeometry(32,32,32,32).rotateX(-Math.PI/2).translate(x0+16,0,z0+16)
    const sites = wrecks.filter(s=>Math.abs(s.x-x0-16)<s.range+21 && Math.abs(s.z-z0-16)<s.range+21)
    const near = rocks.filter(r => Math.abs(r.x-x0-16)<32 && Math.abs(r.z-z0-16)<32)
    const p = floor.getAttribute('position')
    const colors = new T.Float32BufferAttribute(new Float32Array(p.count*3),3)
    for (let i=0; i<p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      p.setY(i,floorAt(x,z))
      let shade = 1
      for (const r of near) {
        const dx = (x-r.x-r.ry*.26)/r.rx, dz = (z-r.z-r.ry*.25)/r.rz
        const d = dx*dx+dz*dz
        if (d < 3.8) shade = Math.min(shade,.18+.82*T.MathUtils.smoothstep(d,.5,3.8))
      }
      for (const s of sites) {
        const dx = x-s.x-.6, dz = z-s.z-.54
        const a = Math.cos(s.yaw)*dx-Math.sin(s.yaw)*dz
        const b = Math.sin(s.yaw)*dx+Math.cos(s.yaw)*dz
        const plane = s.beam > 30
        let d = (a/(plane ? 2.1 : s.beam*.54))**2 + (b/(s.length*.5))**2
        if (plane) d = Math.min(d,(a/17)**2+((b-2)/3.7)**2)
        shade = Math.min(shade,.11+.89*T.MathUtils.smoothstep(d,.68,2.1))
      }
      colors.setXYZ(i,.52*shade,.47*shade,.36*shade)
    }
    floor.setAttribute('color',colors)
    floor.computeVertexNormals()
    floor.computeBoundingSphere()
    const tile = new T.Mesh(floor,sand)
    scene.add(tile)
    return tile
  }
  // Maintain a moving window with a full tile of overlap beyond visibility.
  // Dispose evicted geometry so long dives have a bounded GPU footprint.
  let lastTile = Infinity
  function stream(eye:T.Vector3) {
    const cx=Math.round(eye.x/32), cz=Math.round(eye.z/32)
    const key=cx+cz*1024
    if (key===lastTile) return
    lastTile=key
    for (const [id,tile] of tiles) {
      const p=tile.geometry.boundingSphere!.center
      if (Math.abs(p.x/32-cx)>2 || Math.abs(p.z/32-cz)>2) {
        tile.removeFromParent()
        tile.geometry.dispose()
        tiles.delete(id)
      }
    }
    for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++) {
      const id=key+i+j*1024
      if (!tiles.has(id)) tiles.set(id,buildTile(32*(cx+i)-16,32*(cz+j)-16))
    }
  }

  const color = new T.Color()
  const material = wetMaterial(uniforms, 'rock')
  const matrix = new T.Matrix4()
  // Weather the same ellipsoids that the contact solver uses. Shared positions
  // on adjacent facets receive identical displacement to keep each rock closed.
  const shape = new T.IcosahedronGeometry(1, 5)
  shape.deleteAttribute('normal')
  shape.deleteAttribute('uv')
  const boulder = mergeVertices(shape)
  const vertices = boulder.getAttribute('position')
  const tint = new T.Float32BufferAttribute(new Float32Array(vertices.count * 3), 3)
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i)
    const k = rockRadius(x, y, z)
    vertices.setXYZ(i, x * k, y * k, z * k)
    const algae = T.MathUtils.smoothstep(y + (k - .955) * 2, .1, .93)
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
    const tone = .78+.18*Math.sin(.31*r.x+.09*r.z)+.08*Math.cos(.43*r.y)
    crags.setColorAt(i,color.setRGB(tone,tone*.99,tone*(r.y < -24 ? 1.09 : .91)))
  })
  scene.add(crags)
  const invertebrates = rockLife(scene, uniforms, boulder)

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
  const updateDetails = [nearby(crags, 32), nearby(gravel, 11), ...invertebrates]
  return (eye: T.Vector3) => {
    stream(eye)
    for (const tile of tiles.values()) tile.visible = tile.geometry.boundingSphere!.distanceToPoint(eye) < 35
    updateDetails.forEach(update => update(eye))
  }
}

// A cold-water sea fan. Each twig is a short taper of the same colony,
// branching mostly within a single plane perpendicular to the current.
function seaFan() {
  const points: number[] = [], colors: number[] = [], indices: number[] = []
  const random = randomSequence(8230)
  function twig(x: number, y: number, z: number, a: number, length: number, level: number) {
    const bend = (random() - .5) * .48
    const radius = .004 + .0028 * level
    const first = points.length / 3
    const steps = level < 2 ? 1 : 2
    for (let k = 0; k <= steps; k++) {
      if (k > 0) {
        a += bend
        x += length / steps * Math.sin(a)
        y += length / steps * Math.cos(a)
        z += length * (random() - .5) * .32
      }
      const r = radius * (1 - (level ? .24 : .72) * k / steps)
      const light = (.93 - level * .145) * (1 + k * .13)
      for (let j = 0; j < 4; j++) {
        const w = Math.cos(j * Math.PI / 2) * r
        points.push(x + w * Math.cos(a), y - w * Math.sin(a), z + Math.sin(j * Math.PI / 2) * r)
        colors.push(light, light * (.61 + y * .8), light * (.49 + y * .93))
        if (k) {
          const m = first + k * 4 + j, n = first + k * 4 + (j + 1) % 4
          indices.push(m - 4, m, n, m - 4, n, n - 4)
        }
      }
    }
    if (!level) return
    for (const sign of [-1, 1]) {
      twig(x, y, z, .74 * a + sign * (.29 + random() * .37), length * (.60 + random() * .25), level - 1)
    }
  }
  for (let i = -2; i <= 2; i++) twig(0, -.016, 0, i * .55, .215 + .062 * random(), 4)
  const fan = new T.BufferGeometry()
  fan.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  fan.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  fan.setIndex(indices)
  fan.computeVertexNormals()
  return fan
}

// Seat each colony on the visible surface, using the same deformed rock
// geometry that gets drawn.
function rockLife(scene: T.Group, uniforms: WaterUniforms, boulder: T.BufferGeometry) {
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
  const branches = wetMaterial(uniforms, 'fan')
  branches.emissive.set(0x50180c)
  const fans = new T.InstancedMesh(seaFan(), branches, rocks.length * 2)
  const stone = new T.Mesh(boulder)
  const probe = new T.Raycaster()
  const placement = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  let count = 0, colonies = 0
  const scatter = randomSequence(7304)
  for (const rock of rocks) {
    stone.position.set(rock.x,rock.y,rock.z)
    stone.rotation.y = rock.flipped ? Math.PI : 0
    stone.scale.set(rock.rx,rock.ry,rock.rz)
    stone.updateMatrixWorld()
    if (rock.y > -3 || (rock.ry<5 && Math.hypot(rock.x,rock.z)>128 && scatter()>.18 &&
      !wrecks.some(s=>Math.hypot(s.x-rock.x,s.z-rock.z)<30))) continue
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
      const normal = hit.face.normal.clone().applyQuaternion(stone.quaternion).divide(stone.scale).normalize()
      placement.position.copy(hit.point).addScaledVector(normal, .002)
      placement.quaternion.setFromUnitVectors(up, normal)
      placement.rotateY(random() * Math.PI)
      placement.scale.setScalar(.12 + random() * .12)
      placement.updateMatrix()
      stars.setMatrixAt(count, placement.matrix)
      stars.setColorAt(count++, new T.Color(i === 0 ? 0xff5921 : 0xff993a))
    }
    for (let i = 0; i < 2; i++) {
      probe.ray.origin.set(rock.x + side * rock.rx * (.18 + i * .48 + .1 * scatter()),
        rock.y + rock.ry * 1.5, rock.z + rock.rz * (.56 - scatter() * .7))
      const hit = probe.intersectObject(stone)[0]
      if (!hit?.face) continue
      const normal = hit.face.normal.clone().applyQuaternion(stone.quaternion).divide(stone.scale).normalize()
      placement.position.copy(hit.point)
      placement.quaternion.setFromUnitVectors(up, normal.lerp(up, .66).normalize())
      placement.rotateY((scatter() - .5) * 2.4)
      placement.scale.setScalar(.49 + scatter() * .90)
      placement.updateMatrix()
      fans.setMatrixAt(colonies, placement.matrix)
      fans.setColorAt(colonies++, new T.Color(i === 0 ? 0xff643e : 0xffac48))
    }
  }
  // Bright fans colonise the high-flow margins of the windows and the
  // exposed ledge beside the offshore summit. Keep their trunks in silt.
  for (const [x,z] of [[37,-9],[57,18],[85,12],[101,-12],[-36,197],[-219,21],[-173,-3],[-13,-200],
    [-181,82],[-174,82],[-173,75],[-168,71],[88,-93],[76,-90],[-181,65],[-10,-193],
    [-7,-199],[-8,169],[-2,163],[2,159],[-86,-126],[-90,-133],[-95,-121],[66,107],[-227,21],[-101,140],[-94,-45]]) {
    for (let i=0;i<7;i++) {
      const u=x+scatter()*3-1.5,v=z+scatter()*2-1
      placement.position.set(u,floorAt(u,v)-.05,v)
      placement.rotation.set(.35*scatter(),2.3*scatter()-1,.4-scatter()*.8)
      placement.scale.setScalar(1.15+scatter()*1.9)
      placement.updateMatrix()
      fans.setMatrixAt(colonies,placement.matrix)
      fans.setColorAt(colonies++,new T.Color(i%3 ? 0xfa7047 : 0xffb444))
    }
  }
  stars.count = count
  fans.count = colonies
  scene.add(stars, fans)
  return [nearby(stars, 18), nearby(fans, 11)]
}

function kelp(scene: T.Group, uniforms: WaterUniforms) {
  const random = randomSequence(817)
  // The view frustum culls individual patches instead of transforming
  // every blade on the entire dive site.
  type Patch = { points: number[], colors: number[], uv: number[], indices: number[] }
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
    if (r.y > -3 || r.x > 16 || r.y < -19 || Math.hypot(r.x,r.z)>135) continue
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
  for (const [x, z, height] of [
    [-2.55,-3,4.65], [3.1,-3.4,3.85], [2.3,-5,3.8], [-2.98,-6.1,5.6],
    [-2.1,-2.6,3.2], [1.94,-2.52,2.65], [-1.65,-2.28,1.32], [2.4,-2.1,1.82],
  ]) {
    clump(x, floorAt(x, z) - .08, z, height)
  }
  // Scattered kelp beds follow shallow bottom, independent of the drop.
  for (let i=0;i<240;i++) {
    const cx=random()*337-228, cz=random()*403-207
    if (floorAt(cx,cz)<-19 || (cx>10 && cz>-50 && cz<40)) continue
    for (let j=0;j<6;j++) {
      const x=cx+random()*7-3.5,z=cz+random()*7-3.5
      clump(x,floorAt(x,z)-.1,z,.43+random()**2*3.9)
    }
  }
  for (const [x,z] of [[-181,84],[-175,84],[-174,80],[-169,74],[-166,71],[-175,66],[-180,62]]) {
    for (let i=0;i<15;i++) {
      const u=x+random()*2-1,v=z+random()*2-1
      clump(u,floorAt(u,v)-.14,v,1.6+random()**2*4.4)
    }
  }
  // The shallow sill runs between the kelp channel and the western canyon.
  // Leave lanes of sand between stands, with the tallest fronds on the edge.
  for (let i=0;i<24;i++) {
    const x=-39-i*4.2, z=-7+7*Math.sin(i*.57)
    for(let j=0;j<15;j++) {
      const u=x+random()*5-2.5, v=z+random()*6-3
      const y=floorAt(u,v)
      clump(u,y-.06,v,Math.min(-y-.65,.45+random()**2*4.9))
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
    // Allow for the current pushing the blade tips outside their rest pose.
    fronds.boundingSphere!.radius += 1.5
    const bed = new T.Mesh(fronds, foliage)
    scene.add(bed)
    return bed
  })
  return (eye: T.Vector3) => {
    for (const bed of beds) bed.visible = bed.geometry.boundingSphere!.distanceToPoint(eye) < 22
  }
}

// One shared instance buffer drives five shoal profiles. Heights, fork
// depth and fin shape vary independently of the markings on each flank.
function shoalShape(marking: number, height: number, tail: number, fork: number,
  sail: number, back: number, side: number, belly: number, fins: number) {
  const body = new T.BufferGeometry()
  const palette = [back, side, belly, fins].map(tint => new T.Color(tint).toArray())
  const outline = [[.5,0,0],[.36,height*.7,.058],[.16,height,.072],[-.14,height*.77,.035],
    [-.34,.026,.014],[-.5,tail,.005]]
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  for (let i = 0; i < outline.length; i++) {
    const [x, h, w] = outline[i]
    for (let j = 0; j < 8; j++) {
      const angle = j * Math.PI / 4
      const y = Math.cos(angle)
      vertices.push(x + (i === 5 ? fork * (1 - Math.abs(y)) : 0), y * h, Math.sin(angle) * w)
      colors.push(...palette[i === 5 ? 3 : y > .3 ? 0 : y < -.3 ? 2 : 1])
      if (i > 0) {
        const a = i * 8 + j, b = i * 8 + (j + 1) % 8
        indices.push(a - 8, a, b, a - 8, b, b - 8)
      }
    }
  }
  const dorsal = vertices.length / 3
  vertices.push(.17,height*.93,0, -.018,height+sail,0, -.127,height*.72,0)
  colors.push(...palette[0], ...palette[3], ...palette[0])
  indices.push(dorsal, dorsal + 1, dorsal + 2)
  for (const side of [-1, 1]) {
    const fin = vertices.length / 3
    vertices.push(.257,-.011,.068 * side, .11,-.073,.117 * side, .143,-.012,.077 * side)
    colors.push(...palette[1], ...palette[3], ...palette[1])
    indices.push(fin, fin + 1, fin + 2)
  }
  body.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  body.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  body.setIndex(indices)
  body.computeVertexNormals()
  body.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(vertices.length / 3 * 2).fill(marking), 2))
  return body
}

function shoals(scene: T.Group, uniforms: WaterUniforms) {
  const random = randomSequence(1740)
  const shoalShapes = [
    shoalShape(0,.122,.106,.10,.067,0x375b76,0x83abc0,0xe2e7e9,0xe19938), // scad
    shoalShape(1,.088,.126,.13,.038,0x186762,0x8bb4be,0xe7edf2,0x485c70), // mackerel
    shoalShape(2,.208,.122,.06,.083,0xe3b242,0xffda68,0xeae4c9,0xd78b27), // sergeant major
    shoalShape(3,.146,.084,.018,.042,0x325633,0x349577,0xf2aa6a,0xe27348), // wrasse
    shoalShape(4,.077,.105,.125,.037,0x175890,0x499cbd,0xe0e6d4,0xffc437), // fusilier
  ]
  const fish = new T.InstancedMesh(shoalShapes[0], wetMaterial(uniforms, 'fish'), 103)
  fish.boundingSphere = new T.Sphere(new T.Vector3(0,-5,0),11)
  const matrix = new T.Matrix4(), size = new T.Vector3()
  const school = Array.from({ length: fish.count }, (_, i) => ({
    phase: i < 88 ? Math.floor(i / 22) * 1.57 + (random() - .5) * .76 : .14 + (random() - .5) * .79,
    y: i < 88 ? -4.5 + (random() - .5) * 1.46 : -5.67 + .76 * (random() - .5),
    radius: i < 88 ? 6.6 + random() * 3.5 : 3.9 + 1.68 * random(),
    length: i < 88 ? .17 + .19 * random() : .25 + .18 * random(),
  }))
  // Give open water its own wildlife, even far from a wreck. A fixed
  // pool shares the animated instance buffer. Cell coordinates determine
  // the school's home, so returning to an area brings back the same fish.
  const groups = Array.from({length:25},()=>{
    const group=fish.clone()
    group.instanceMatrix=fish.instanceMatrix
    scene.add(group)
    return group
  })
  let lastX=Infinity, lastZ=Infinity
  return (time: number, eye:T.Vector3) => {
    const cx=Math.round(eye.x/19),cz=Math.round(eye.z/19)
    if (cx!==lastX || cz!==lastZ) {
      lastX=cx
      lastZ=cz
      let i=0
      for (let x=cx-2;x<=cx+2;x++) for (let z=cz-2;z<=cz+2;z++) {
        const group=groups[i++]
        const rng=randomSequence(Math.imul(x,73856093)^Math.imul(z,19349663))
        const u=x*19+8*rng()-4,v=z*19+8*rng()-4
        const local=x===0 && z===0
        const scale=local?1:.9+rng()*.36
        const depth=Math.min(-floorAt(u,v)-1.6,4.3+rng()*3.9)
        group.position.set(local?0:u,local?0:4.5*scale-depth,local?0:v)
        group.rotation.y=local?0:rng()*6.28
        group.scale.setScalar(scale)
        const species = Math.floor(rng() * shoalShapes.length)
        group.geometry = shoalShapes[species]
        group.count = species === 2 || species === 3 ? 32 : local ? fish.count : Math.floor(54+rng()*45)
      }
    }
    for (const group of groups) {
      const {x,z}=group.position
      group.visible=eye.y>-24 && (eye.x-x)**2+(eye.z-z)**2<32**2 &&
        !(x>10 && x<130 && z>-56 && z<46)
    }
    if (eye.y<=-24) return
    school.forEach((f, i) => {
      const a = f.phase + time * (i < 88 ? .053 : -.125)
      const x = f.radius * Math.sin(a), z = -f.radius * Math.cos(a)
      const y = f.y + .28 * Math.sin(2 * a + i + .58 * time)
      matrix.makeRotationY(-a + (i < 88 ? 0 : Math.PI) + .062 * Math.sin(time * 10 + i))
      fish.setMatrixAt(i, matrix.scale(size.setScalar(f.length*1.32)).setPosition(x, y, z))
    })
    fish.instanceMatrix.needsUpdate = true
  }
}

// A compact school follows a shared elliptical path. A delay along its
// length carries turns and changes in depth from the leaders to the tail.
function sprats(scene: T.Group, uniforms: WaterUniforms) {
  const shape = new T.BufferGeometry()
  const outline = [[.5,0], [.22,.091], [-.17,.063], [-.32,.02], [-.5,.085],
    [-.43,0], [-.5,-.085], [-.32,-.02], [-.12,-.061], [.24,-.08]]
  const vertices: number[] = [], indices: number[] = [], colors: number[] = []
  // Separate the two flanks at the dorsal ridge so their normals stay
  // reflective even on fish that only cover a handful of pixels.
  for (const side of [-1, 1]) {
    const start = vertices.length / 3
    vertices.push(.05,0,.021 * side)
    colors.push(.8,.91,1)
    outline.forEach(([x,y], i) => {
      vertices.push(x,y,0)
      const shade = y > 0 ? .07 : .78
      colors.push(.72 * shade, .87 * shade, shade)
      const a = start + i + 1, b = start + (i + 1) % outline.length + 1
      if (side > 0) indices.push(start, a, b)
      else indices.push(start, b, a)
    })
  }
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  const school = new T.InstancedMesh(shape, wetMaterial(uniforms, 'sprat'), 218)
  school.boundingSphere = new T.Sphere(new T.Vector3(), 5.3)
  school.position.set(0,-4.99,-8.7)
  const random = randomSequence(422)
  const shoal = Array.from({ length: school.count }, () => {
    const lag = random() * 2 - 1
    const radius = Math.sqrt(random() * (1 - lag * lag))
    const angle = random() * Math.PI * 2
    return { lag, side: radius * Math.cos(angle), rise: radius * Math.sin(angle),
      size: .177 + random() * .105, beat: random() * Math.PI * 2 }
  })
  const pose = new T.Object3D()
  scene.add(school)
  const shoals = [[-7,-16,-190],[-11,-29,-191],[-5,-41,-195],[-9,-54,-188],[-8,-68,-193],[-10,-79,-195],[-12,-90,-198],[-211,-71,20],[-218,-18,16],[-221,-40,19],[-224,-88,26],[79,-10,-93],[-94,-10,-129],[73,-16,100],[-92,-5,143],[-175,-5,71],
    [-6,-57,-48],[-3,-23,-36],[-4,-41,-39],[-6,-8,-85],[-7,-11,-116],[-10,-10,-148],
    [-39,-4,-7],[-66,-5,-9],[-93,-4,-3],[-121,-5,-10],[0,-4,33],[4,-6,59],[-3,-7,86],[3,-9,114],[4,-12,142],
    [41,-74,190],[-163,-7,10],[-172,-11,-19],[-8,-8,-192],[2,-8,165],[-36,-10,197],[-96,-10,-47],[-9,-10,-46],[38,-8,-6],[59,-9,19],[105,-8,-9]].map(([x,y,z]) => {
    const fish = school.clone()
    fish.instanceMatrix = school.instanceMatrix
    fish.position.set(x,y,z)
    fish.rotation.y=random()*Math.PI*2
    fish.scale.setScalar(.73+random()*.55)
    fish.count=Math.floor((.37+random()*.63)*school.count)
    scene.add(fish)
    return fish
  })
  const schools = [school,...shoals]
  function update(time: number, eye: T.Vector3) {
    for (const fish of shoals) {
      fish.visible = fish.position.distanceToSquared(eye) < 36**2
    }
    if (eye.lengthSq()>36**2 && !shoals.some(s=>s.visible)) return
    const centre = time * .31 + .17
    const stretch = .67 + .18 * Math.sin(time * .82)
    shoal.forEach((f, i) => {
      const a = centre - f.lag * stretch + .018 * Math.sin(f.beat + time * 2.6)
      const sin = Math.sin(a), cos = Math.cos(a)
      const height = .46 * Math.sin(3 * a + .38 * time) + .53 * f.rise / stretch
      const bank = .62 * Math.sin(4 * a + time * .44) + .15 * Math.sin(f.beat + time)
      const r = f.side * .81
      pose.position.set((3.12 + r) * sin, height, -(1.84 + r) * cos)
      pose.rotation.set(bank, -Math.atan2(1.84 * sin, 3.12 * cos), .36 * Math.cos(3 * a + .38 * time), 'YZX')
      pose.scale.setScalar(f.size)
      pose.updateMatrix()
      school.setMatrixAt(i, pose.matrix)
    })
    school.instanceMatrix.needsUpdate = true
  }
  return {schools,update}
}

// Recycle the waterborne particles in a camera-centred volume. Advect them in
// world space so motion past the pilot's camera indicates relative water speed.
function plankton(scene: T.Group) {
  const random = randomSequence(1008)
  const geometry = new T.BufferGeometry()
  const xyz = new T.Float32BufferAttribute(new Float32Array(2700 * 3), 3)
  for (let i = 0; i < xyz.array.length; i++) xyz.array[i] = (random() - .5) * 16
  geometry.setAttribute('position', xyz)
  const displacement = new T.Vector3()
  const points = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { displacement: { value: displacement } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      uniform vec3 displacement;
      varying float alpha;
      void main() {
        vec3 offset = mod(position + displacement - cameraPosition + 8., 16.) - 8.;
        vec4 view = viewMatrix * vec4(cameraPosition + offset, 1.);
        float d = length(offset);
        gl_Position = projectionMatrix * view;
        float seed = fract(float(gl_VertexID) * .618);
        gl_PointSize = clamp((3.5 + 7. * seed) / d, 1., 8.);
        alpha = (1. - smoothstep(-.18, .0, cameraPosition.y + offset.y)) * (.13 + .52 * seed) * (1. - smoothstep(2., 8., d)) * smoothstep(.12,.7,d);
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
  return displacement
}

export function createOcean(scene: T.Scene, hull: T.Vector3) {
  scene.background = new T.Color(0x12627b)
  scene.fog = new T.FogExp2(0x074269, .105)
  const sun = new T.DirectionalLight(0xd4fbfb, 2.12)
  sun.position.set(-.48,.77,-.42)
  scene.add(sun, new T.HemisphereLight(0x89dffb, 0x213853, 1.48))
  function texture(name: string) {
    const tile = new T.TextureLoader().load('/'+name+'.webp')
    tile.wrapS=tile.wrapT=T.RepeatWrapping
    return tile
  }
  const overhang = new T.DataTexture(Uint8Array.from(cover,v=>Math.round(v*255)),columns,rows,T.RedFormat)
  overhang.minFilter = overhang.magFilter = T.LinearFilter
  overhang.needsUpdate = true
  const uniforms = {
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
  const grotto = createGrotto(submerged,wetMaterial(uniforms,'rock'),wetMaterial(uniforms,'fan'))
  const updateKelp = kelp(submerged, uniforms)
  const swim = shoals(submerged, uniforms)
  const school = sprats(submerged, uniforms)
  const motes = plankton(submerged)
  const caveFog = new T.Color(0x03181e)
  function update(time: number, camera: T.PerspectiveCamera, speed: number) {
    if (time < uniforms.clock.value) motes.setScalar(0)
    const dt = Math.max(0, Math.min(.25, time - uniforms.clock.value))
    uniforms.clock.value = time
    updateSurface(camera)
    // At this elevation the reflecting surface is opaque. Keep the water,
    // sky, cable and exterior in the title shot and skip the hidden reef.
    submerged.visible = camera.position.y < .8
    if (!submerged.visible) return
    swim(time,camera.position)
    school.update(time, camera.position)
    const eye = camera.position
    uniforms.cave.value = Math.max(0,heightAt(cover,eye.x,eye.z)) * (1-T.MathUtils.smoothstep(eye.y,-4,-1))
    scene.fog!.color.set(0x074269).lerp(caveFog, shelter(eye.x,eye.y,eye.z))
    updateReef(eye)
    grotto(time,eye)
    updateKelp(eye)
    const flow = flowAt(eye.x, eye.y, eye.z, time, speed, uniforms.drift.value)
    motes.addScaledVector(flow, dt)
    motes.y -= .014 * dt
  }
  return { uniforms, update, submerged, schools:school.schools }
}
