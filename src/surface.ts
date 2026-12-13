import * as T from 'three'
import type { WaterUniforms } from './ocean'
import { waveShader } from './waves'

export const daylight = /* glsl */ `
  uniform sampler2D sky;
  uniform float warmth;
  vec3 atmosphere(vec3 dir) {
    float azimuth = atan(dir.x, -dir.z) * .15915494;
    float h = max(.0, dir.y);
    vec2 coord = vec2(.699 + azimuth, asin(min(1., h)) * .63661977);
    // Wrap the gradients as well as the texture at the panorama seam.
    vec2 dx = dFdx(coord), dy = dFdy(coord);
    dx.x -= floor(dx.x + .5);
    dy.x -= floor(dy.x + .5);
    vec3 light = textureGrad(sky, coord, dx, dy).rgb * vec3(1.1, 1.19, 1.26);
    light += vec3(.14,.16,.19) * smoothstep(.09, .45, h);
    float glow=max(0.,dot(dir,normalize(vec3(-.5,.12,-.83))));
    float warm=max(0.,warmth);
    light *= mix(vec3(1.),vec3(1.6,.72,.45),warm*exp(-h*2.4));
    light += warm*vec3(2.5,.86,.23)*(pow(glow,36.)+3.*pow(glow,2600.));
    light=mix(light,vec3(.54,.62,.68)*dot(light,vec3(.4,.6,.3)),max(0.,-warmth));
    if(sunlight<.05) light+=vec3(1.4,1.7,2.)*pow(glow,1900.);
    return light*sunlight;
  }
`

// Radial grid with centimetre-scale detail near the lens. Vertex displacement
// gives real crest silhouettes and occlusion from either side of the interface.
function oceanGrid() {
  const spokes = 128,
    rings = 88
  const points: number[] = [],
    faces: number[] = []
  for (let i = 0; i <= rings; i++) {
    const radius = 0.12 * (Math.exp((i * 6.55) / rings) - 1)
    for (let j = 0; j < spokes; j++) {
      const a = (j * Math.PI * 2) / spokes
      points.push(radius * Math.cos(a), 0, radius * Math.sin(a))
      if (i === rings) continue
      const p = i * spokes + j,
        q = i * spokes + ((j + 1) % spokes)
      faces.push(p, q, p + spokes, q, q + spokes, p + spokes)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setIndex(faces)
  return geometry
}

export function createSurface(scene: T.Scene, water: WaterUniforms) {
  const sky = new T.TextureLoader().load('/sky.webp')
  sky.colorSpace = T.SRGBColorSpace
  sky.wrapS = T.RepeatWrapping
  const uniforms = { ...water, sky: { value: sky } }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    vertexShader:
      waveShader +
      `
      uniform float clock;
      varying vec3 point;
      varying vec2 slope;
      void main() {
        vec2 p = cameraPosition.xz + position.xz;
        vec3 field = waves(p, clock);
        point = vec3(p.x,field.x,p.y);
        slope = field.yz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }`,
    fragmentShader:
      'uniform float sunlight;\n' +
      daylight +
      `
      uniform float clock;
      uniform sampler2D swell;
      uniform vec3 hull;
      uniform vec4 waterTint;
      varying vec3 point;
      varying vec2 slope;
      void main() {
        vec3 ray = point - cameraPosition;
        float distanceToEye = length(ray);
        ray /= distanceToEye;
        vec2 uv = point.xz * vec2(.49, .68);
        vec2 ripples = vec2(texture2D(swell, uv + clock * vec2(.043, -.068)).r,
                            texture2D(swell, uv.yx*1.37 - clock * .076).r) - .5;
        vec2 chop = vec2(texture2D(swell, uv*3.1 + ripples*.14 - clock*.12).r,
                         texture2D(swell, uv.yx*4.3 - ripples*.11 + clock*.1).r) - .5;
        vec2 fine = vec2(texture2D(swell, uv*15. + chop*.12 - clock*.37).r,
                         texture2D(swell, uv.yx*24. + chop*.18 + clock*.52).r) - .5;
        float radius = length(point.xz - hull.xz);
        float wash = exp(-abs(point.y - hull.y)*11. - abs(radius-.19)*5.);
        vec2 s = slope + .23*ripples + .12*chop + fine*(.076 + .31*wash);
        if (warmth < -.6) {
          vec2 cell = point.xz*5.;
          float phase=fract(clock*2.8+fract(sin(dot(floor(cell),vec2(24.3,61.7)))*823.5));
          vec2 dr=fract(cell)-.5;
          s += dr*sin(69.*(length(dr)-phase*.5))*exp(-abs(length(dr)-.43*phase)*27.)*(1.-phase);
        }
        vec3 n = normalize(vec3(-s.x, 1., -s.y));
        float facing = clamp(abs(dot(ray,n)),0.,1.);
        float fresnel = .021 + .979*pow(1.-facing,5.);
        vec3 color;
        float alpha;
        if (gl_FrontFacing) {
          vec3 mirror = reflect(ray, n);
          mirror.y = abs(mirror.y);
          vec3 reflection = atmosphere(mirror);
          float specular = pow(max(0.,dot(mirror,normalize(vec3(-.40,.74,-.55)))),380.);
          vec3 sea = mix(vec3(.004,.044,.057), vec3(.025,.20,.204), .45 + point.y*3.3 + ripples.x*.22);
          sea = mix(sea,waterTint.rgb*(.56+point.y*1.65+.28*ripples.x),waterTint.a);
          color = mix(sea*sunlight, reflection, fresnel) + vec3(2.2,2.04,1.76)*specular*sunlight;
          float froth = wash * smoothstep(.18,.55, fine.y + chop.x*.45);
          color = mix(color, vec3(.63,.82,.81), froth*.54);
          alpha = mix(.48, 1., max(smoothstep(.0, .69, 1. - facing),smoothstep(.32,.78,cameraPosition.y)));
        } else {
          // Total internal reflection outside the escape cone.
          vec3 transmitted = refract(ray, -n, 1.333);
          float window = smoothstep(.65,.704,facing);
          vec3 reflection = mix(vec3(.002,.033,.066),vec3(.006,.202,.236),pow(1.-facing,2.));
          vec3 light = atmosphere(transmitted + vec3(.00001,0.,0.));
          reflection = mix(reflection,waterTint.rgb*(.42+1.-facing),waterTint.a);
          color = mix(reflection*sunlight, light * vec3(.76,1.,1.), window * (1.-fresnel));
          vec3 sea = mix(vec3(.003,.20,.27),waterTint.rgb,waterTint.a);
          color = mix(sea*sunlight,color,exp(-.16*distanceToEye));
          color += sunlight*vec3(.014,.066,.059)*(ripples.y+chop.x*.7);
          alpha = exp(-.075*distanceToEye);
        }
        alpha *= smoothstep(-2.6, -1.25, cameraPosition.y);
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(oceanGrid(), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  scene.add(mesh)
  return { uniforms, mesh }
}
