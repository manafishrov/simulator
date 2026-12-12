import * as T from 'three'
import { ceiling, columns, crown, floorAt, headland, heightAt, randomSequence, rows, skylights } from './terrain.ts'

// Split the headland into tiles so only nearby rock faces reach the GPU.
function cliffs(scene: T.Scene, material: T.Material) {
  const tiles: T.Mesh[] = []
  const stride = 32
  for (let v = 0; v < rows-1; v += stride) {
    for (let u = 0; u < columns-1; u += stride) {
      const w = Math.min(stride, columns-1-u), h = Math.min(stride, rows-1-v)
      const p: number[] = [], faces: number[] = [], colors: number[] = []
      for (const layer of [ceiling,crown]) {
        for (let j = 0; j <= h; j++) {
          for (let i = 0; i <= w; i++) {
            const k = u+i + columns*(v+j), a = p.length/3, b = a+w+1
            const y = layer[k]
            p.push(headland.x+(u+i)*headland.step,y,headland.z+(v+j)*headland.step)
            const grain = .7+.27*Math.sin(y*6+.44*(i+u)+.29*(j+v))
            colors.push(.17*grain,.16*grain,.13*grain)
            if (i === w || j === h) continue
            const solid = (n: number) => crown[n] > ceiling[n]
            const top = layer === crown
            if (solid(k) || solid(k+1) || solid(k+columns)) faces.push(a,top ? b : a+1,top ? a+1 : b)
            if (solid(k+1) || solid(k+columns) || solid(k+columns+1)) faces.push(b+1,top ? a+1 : b,top ? b : a+1)
          }
        }
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geometry.setIndex(faces)
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      const tile = new T.Mesh(geometry,material)
      scene.add(tile)
      tiles.push(tile)
    }
  }
  return (eye: T.Vector3) => {
    for (const tile of tiles) tile.visible = tile.geometry.boundingSphere!.distanceToPoint(eye) < 24
  }
}

// Cold-water sponge beds in the sheltered reaches. Each colony has its own
// palette and size distribution, from low rust-coloured cups to tall ivory tubes.
function sponges(scene: T.Scene) {
  const rng = randomSequence(482)
  const profile = [[0,0],[.08,0],[.067,.36],[.123,.6],[.112,.67],[.084,.65],[.069,.52],[0,.47]]
  const shape = new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)),10)
  const colors = new T.Float32BufferAttribute(new Float32Array(shape.attributes.position.count*3),3)
  for (let i = 0; i < colors.count; i++) {
    const t = i % profile.length
    const shade = [.19,.26,.58,.96,1.2,.73,.22,.04][t]
    colors.setXYZ(i,shade,shade,shade)
  }
  shape.setAttribute('color',colors)
  const pose = new T.Object3D(), color = new T.Color()
  const beds: T.InstancedMesh[] = []
  const material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  for (const [x,z,spread,tint,size] of [[35,-4,8,0xcd7534,.71],[58,17,10,0xe19d53,1.08],
    [65,-24,10,0xd7ccaf,1.7],[82,-4,8,0x963c25,.94],[104,-9,8,0xe3c696,1.27]]) {
    const bed = new T.InstancedMesh(shape,material,480)
    for (let i=0; i<40; i++) {
      const a = rng()*Math.PI*2, d = spread*Math.sqrt(rng())
      for (let j=0; j<12; j++) {
        const px = x+d*Math.sin(a)+rng()-.5, pz = z+d*Math.cos(a)+rng()-.5
        pose.position.set(px,floorAt(px,pz)-.08,pz)
        pose.rotation.set(.7-rng()*1.4,rng()*6.28,.58-rng()*1.16)
        pose.scale.setScalar((.33+rng())*size)
        pose.updateMatrix()
        bed.setMatrixAt(i*12+j,pose.matrix)
        bed.setColorAt(i*12+j,color.setHex(tint).multiplyScalar(.35+.64*rng()))
      }
    }
    bed.computeBoundingSphere()
    scene.add(bed)
    beds.push(bed)
  }
  return (eye: T.Vector3) => {
    for (const bed of beds) bed.visible = eye.x > 13 && eye.y < -1 && bed.boundingSphere!.distanceToPoint(eye) < 18
  }
}

// Narrow shafts of daylight follow the actual holes in the roof. Suspended
// sediment drifts down through them. Gas rises from fissures in the north trench.
function plumes(scene: T.Scene) {
  const rng = randomSequence(917)
  const positions: number[] = [], data: number[] = []
  const time = { value: 0 }
  for (const [x,z,r] of [...skylights,[58,-26,-.26],[63,-24,-.36],[67,-22,-.19],[80,-5,-.32]]) {
    const bottom = floorAt(x,z)
    const top = r > 0 ? -.5 : heightAt(ceiling,x,z)
    for (let i=0; i<490; i++) {
      const a = rng()*6.28, d = Math.sqrt(rng()) * Math.abs(r)
      positions.push(x+Math.sin(a)*d,bottom,z+Math.cos(a)*d)
      data.push(top-bottom,rng(),r > 0 ? 1 : -1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('drift',new T.Float32BufferAttribute(data,3))
  const particles = new T.Points(geo,new T.ShaderMaterial({
    uniforms: {time}, transparent:true, blending:T.AdditiveBlending, depthWrite:false,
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
  }))
  particles.frustumCulled = false
  scene.add(particles)
  return (t: number, eye: T.Vector3) => {
    time.value = t
    particles.visible = eye.x > 13 && eye.y < -1
  }
}

export function createGrotto(scene: T.Scene, material: T.Material) {
  const rocks = cliffs(scene,material)
  const bubbles = plumes(scene)
  const colonies = sponges(scene)
  return (time: number, eye: T.Vector3) => {
    rocks(eye)
    bubbles(time,eye)
    colonies(eye)
  }
}
