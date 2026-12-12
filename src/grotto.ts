import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { floorAt, meridian, nearRelic, randomSequence, relics } from './terrain'

// Each bell is a fluted cup on a long stalk. The vertex colours
// brighten along the ribs and at the curled lip. One mesh draws the colonies.
function bellGarden(scene: T.Scene) {
  const rng = randomSequence(3305)
  const p: number[] = [], colors: number[] = [], indices: number[] = []
  const profile = [[.035,0],[.024,.22],[.018,.64],[.041,.73],[.106,.79],[.153,.93],[.17,1],[.128,.97],[.084,.86],[0,.8]]
  for (let j = 0; j < profile.length; j++) {
    const [r,y] = profile[j]
    for (let i = 0; i < 18; i++) {
      const a = i * Math.PI / 9
      const radius = r * (i%2 ? .87 : 1)
      p.push(radius*Math.cos(a), y + (j===6 && i%2 ? .028 : 0), radius*Math.sin(a))
      const v = j === 6 ? 2.7 : j < 4 ? .11 : i%2 ? .28 : .77
      colors.push(v,v,v)
      if (j > 0) {
        const m = j*18+i, n = j*18+(i+1)%18
        indices.push(m-18,m,n,n,n-18,m-18)
      }
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(p,3))
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  shape.setIndex(indices)
  const clock = {value: 0}
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position;
      float phase = instanceMatrix[3].x + instanceMatrix[3].z*.5;
      transformed.x += .13*position.y*position.y * sin(clock*.84+phase+position.y*1.4);
      transformed.z += .09*position.y*position.y * cos(clock*.71+phase);
      vColor.rgb *= .74 + .26*sin(clock*1.6+phase+position.y);
    `)
  }
  const colonies = new T.InstancedMesh(shape, material, 1200)
  const pose = new T.Object3D(), color = new T.Color()
  let total = 0
  function clump(x: number, z: number, size: number, tint: number, count: number) {
    for(let i=0;i<count;i++) {
      const angle = rng()*Math.PI*2
      const radius = Math.sqrt(rng())*size*.52
      const a = x+radius*Math.cos(angle), b = z+radius*Math.sin(angle)
      pose.position.set(a,floorAt(a,b)-.08,b)
      pose.rotation.set(.5-rng(), angle, .44-rng()*.88)
      pose.scale.setScalar(size*(.28+.87*rng())*(1-.59*radius/size))
      pose.updateMatrix()
      if (nearRelic(a,b)) continue
      colonies.setMatrixAt(total,pose.matrix)
      colonies.setColorAt(total++,color.setHex(tint).multiplyScalar(.5+rng()))
    }
  }
  for (let i=0;i<16;i++) {
    const z = -5.4 - i*.88
    clump(i%2 ? 1.06 : -3.66, z, .76+1.33*rng(), i%3 ? 0x34fbf1 : 0x7692ff, 10)
  }
  const entranceCount = total
  for (let i=0;i<91;i++) {
    const angle = rng()*6.283, r = Math.sqrt(rng())*12.8
    clump(-1+Math.sin(angle)*r, -28+Math.cos(angle)*r, .47+2.22*rng(),
      [0x26e1ff,0xda58ff,0xff765c,0x63ffd3,0x797aff][i%5], 10)
  }
  colonies.count = total
  // The first frame only draws the entrance. Cull against the entire garden.
  colonies.computeBoundingSphere()
  scene.add(colonies)
  return (time: number, eye: T.Vector3) => {
    colonies.visible = eye.z < 7 && eye.y < -1.8
    colonies.count = eye.z > -6 ? entranceCount : total
    clock.value = time
  }
}

// The rim also acts as a clock. Its luminous inlays fill a third at a time
// as the pilot finds the three odd objects left in the basin.
function observatory(scene: T.Scene) {
  const r = meridian
  const ring = new T.Group()
  ring.position.set(r.x,r.y,r.z)
  const stone = new T.MeshStandardMaterial({ color: 0x374853, roughness: .78, metalness: .36 })
  const hoop = new T.Mesh(new T.TorusGeometry(r.radius,r.tube,10,108),stone)
  const trim = new T.MeshBasicMaterial({color: 0x379eaa})
  ring.add(hoop)
  for (const dr of [-.127,.127]) {
    const line = new T.Mesh(new T.TorusGeometry(r.radius+dr,.019,5,128),trim)
    line.position.z = .19
    ring.add(line)
  }
  const runes = new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),72)
  const pose = new T.Object3D()
  for (let i=0;i<72;i++) {
    const a = i*Math.PI/36
    pose.position.set(Math.cos(a)*r.radius,Math.sin(a)*r.radius,0)
    pose.rotation.z = a
    pose.scale.set(i%6 ? .14 : .48, i%6 ? .046 : .12,.48)
    pose.updateMatrix()
    runes.setMatrixAt(i, pose.matrix)
  }
  ring.add(runes)
  scene.add(ring)
  const cold = new T.Color(0x57d9e7), warm = new T.Color(0xffc371)
  let previous = -1
  return (count: number, eye: T.Vector3) => {
    ring.visible = eye.z < -5 && eye.y < -2
    if (count === previous) return
    previous = count
    for (let i=0;i<72;i++) runes.setColorAt(i,i < count*24 ? warm : cold)
    runes.instanceColor!.needsUpdate = true
    if (count === 3) trim.color.copy(warm)
  }
}

// Fan-shaped wings carry a travelling wave from the shoulders to the tips.
// The narrower trailing edge and tail follow with a delay.
function rays(scene: T.Scene) {
  const geo = new T.PlaneGeometry(2, 1, 58, 24)
  const xyz = geo.getAttribute('position')
  for (let i=0;i<xyz.count;i++) {
    const x = xyz.getX(i), w = Math.abs(x), v = xyz.getY(i)+.5
    const nose = .33 + .12*Math.exp(-((w-.15)**2)*340) - .51*w**1.47
    const trailing = -.38 + .285*Math.sin(w*Math.PI*.87) + .085*w - .75*Math.exp(-w*84)
    const z = T.MathUtils.lerp(trailing,nose,v)
    xyz.setXYZ(i,x,.11*(1-w)**3*Math.sin(v*Math.PI),z)
  }
  // Close the underside. A foil with thickness keeps a recognisable
  // silhouette when a ray passes the camera at eye level.
  const underside = geo.clone()
  const belly = underside.getAttribute('position')
  for (let i = 0; i < belly.count; i++) belly.setY(i, -belly.getY(i)*.5)
  const joined = mergeGeometries([geo, underside])
  joined.computeBoundingSphere()
  const clock = { value: 0 }
  const animals = Array.from({ length: 4 }, (_,i) => {
    const material = new T.ShaderMaterial({
      uniforms: { clock, phase:{value:i*1.7}, tint: {value:new T.Color(i===3 ? 0xffb433 : i===1 ? 0xcf81ff : 0x2cfcfc)} },
      side: T.DoubleSide,
      vertexShader: `
        uniform float clock, phase;
        varying vec3 body;
        varying float dist;
        void main() {
          body = position;
          vec3 p = position;
          float flap = clock*1.72 + phase - 3.2*abs(p.x) + p.z*1.86;
          p.y += .36*p.x*p.x*sin(flap);
          p.x *= 1.-.14*p.x*p.x*sin(flap)*sin(flap);
          p.x += .13*smoothstep(.32,1.,-p.z)*cos(flap-2.);
          vec4 eye = modelViewMatrix*vec4(p,1.);
          dist = length(eye.xyz);
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform vec3 tint;
        varying vec3 body;
        varying float dist;
        void main() {
          float w = abs(body.x);
          float head = .33+.12*exp(-340.*(w-.15)*(w-.15))-.51*pow(w,1.47);
          float band = head - body.z;
          vec2 cells = vec2(w*24.,band*21.+sin(w*19.));
          float dots = 1.-smoothstep(.085,.17,length(fract(cells)-.5));
          float line = exp(-abs(band-.022)*98.) + .5*exp(-abs(band-.093)*61.);
          float eye = 1.-smoothstep(.016,.024,length(vec2(w-.19,body.z-.264)));
          vec3 skin = mix(vec3(.012,.028,.089),vec3(.074,.193,.267),.5+.5*sin(23.*body.z+7.*w));
          skin += tint * (line + dots*smoothstep(.10,.32,w)*.62 + eye*2.);
          skin += .12 * (1.-smoothstep(.0,.09,w));
          skin += vec3(.09,.25,.27)*smoothstep(.0,.037,-body.y);
          gl_FragColor = vec4(mix(vec3(.008,.018,.057), skin, exp(-.11*dist)),1.);
          #include <colorspace_fragment>
        }`,
    })
    const ray = new T.Mesh(joined,material)
    ray.scale.setScalar([2.17,1.2,1.62,3.25][i])
    scene.add(ray)
    return ray
  })
  return (time: number, count: number, eye: T.Vector3) => {
    clock.value = time
    animals.forEach((ray,i) => {
      ray.visible = eye.z < -4 && eye.y < -2 && (i < 3 || count === 3)
      const a = time*(.17+i*.034) + i*2.53
      const rx = 4.9 + i*.4, rz = 2.26
      ray.position.set(-1 + rx*Math.sin(a), -6.6 - i*.99 + Math.sin(a*2)*.71, -21.9-i*3.4+rz*Math.cos(a))
      ray.rotation.set(.18*Math.sin(a*2), Math.atan2(rx*Math.cos(a),-rz*Math.sin(a)), .41*Math.sin(a), 'YXZ')
    })
  }
}

function lights(scene: T.Scene) {
  const random = randomSequence(875)
  const point: number[] = [], color: number[] = [], radii: number[] = []
  function add(x: number,y: number,z: number,radius: number,tint: number) {
    point.push(x,y,z)
    color.push(...new T.Color(tint).toArray())
    radii.push(radius)
  }
  for (let i=0;i<18;i++) {
    const x = i%2 ? .83 : -3.55, z = -5.9-i*.68
    add(x,floorAt(x,z)+1.05,z,.29,0x44ffff)
  }
  for (let i=0;i<970;i++) {
    const a = random()*6.283, r = random()**.5*12
    add(-1 + r*Math.sin(a), -4.32-random()*8.9, -27+r*Math.cos(a), .029+random()*.105,
      i%4 === 0 ? 0xf782ff : 0x52ebff)
  }
  for (const site of relics) {
    for (let i=0;i<27;i++) {
      add(site.x+random()-.5,site.y+.3+random()*1.9,site.z+random()-.5,.11+random()*.12,0xffb342)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(point,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geo.setAttribute('radius',new T.Float32BufferAttribute(radii,1))
  const clock = {value:0}, pixels = {value:800}
  const glow = new T.Points(geo,new T.ShaderMaterial({
    uniforms:{clock,pixels},vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,pixels;
      attribute float radius;
      varying vec3 tint;
      void main() {
        vec3 p = position;
        float phase = float(gl_VertexID) * 3.51;
        p.y += .17*sin(clock*.84+phase);
        p.x += .105*sin(clock+phase);
        vec4 v = viewMatrix*vec4(p,1.);
        float d = length(v.xyz);
        gl_Position = projectionMatrix*v;
        gl_PointSize = clamp(radius*pixels/max(.1,-v.z),2.,164.);
        tint = color*(.62+.38*sin(clock*1.8+phase))*(1.-smoothstep(6.,19.,d));
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main() {
        vec2 q = gl_PointCoord-.5;
        float d = dot(q,q);
        gl_FragColor = vec4(tint*(1.7*exp(-420.*d)+.32*exp(-24.*d)),1.);
        #include <colorspace_fragment>
      }`,
  }))
  scene.add(glow)
  return (time: number, height: number) => {
    clock.value = time
    pixels.value = height
  }
}

// Long colonies suspend threads of light from the roof. Pulses travel
// down each strand at a slightly different rate, like a comb jelly's cilia.
function veils(scene: T.Scene) {
  const rng = randomSequence(503)
  const points: number[] = [], colors: number[] = [], coords: number[] = [], indices: number[] = []
  for (const [x,z,width,length] of [[-7,-20,3,4.1],[5,-22,3,4.7],[-8,-33,6,5.1],
    [3,-36,6,5.7],[8,-27,3,4.6],[-2,-38,5,6.4],[-3.46,-10,.92,1.84],[1.38,-12,1.12,2.21]]) {
    for (let i=0;i<width*16;i++) {
      const u = rng()-.5
      const a = x+u*width, b = z + Math.sin(u*8)*.82 + rng()*.5
      const size = length*(.35+rng()*.65)*(1-u*u*2)
      const tint = new T.Color().setHSL(.48+.26*rng(),.93,.64)
      const r = .003 + .011*rng()
      for (let j=0;j<=18;j++) {
        const k = points.length/3
        const t = j/18
        for (const side of [-1,1]) {
          points.push(a+r*side,-3.26-size*t,b)
          colors.push(tint.r,tint.g,tint.b)
          coords.push(t,size)
        }
        if (j) indices.push(k-2,k-1,k,k,k-1,k+1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  geo.setIndex(indices)
  const clock = {value:0}
  const silk = new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{clock},vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock;
      varying vec3 tint;
      void main() {
        vec3 p = position;
        float angle = p.z + p.x + clock*.69 + uv.x*3.;
        p.xz += uv.x*uv.y*vec2(.087*cos(angle), .059*sin(angle*1.5));
        vec4 eye = viewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        float pulse = .5+.5*sin(uv.x*14. + uv.y*6. - clock*2.2);
        tint = color*(.085+.74*pow(pulse,6.)+.94*smoothstep(.9,1.,uv.x))*exp(-length(eye.xyz)*.155);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  }))
  scene.add(silk)
  return (time: number) => { clock.value = time }
}

export function createGrotto(scene: T.Scene) {
  const garden = bellGarden(scene)
  const arch = observatory(scene)
  const swim = rays(scene)
  const glow = lights(scene)
  const silk = veils(scene)
  return (time: number, eye: T.Vector3, count: number, height: number) => {
    garden(time,eye)
    arch(count,eye)
    swim(time,count,eye)
    glow(time,height)
    silk(time)
  }
}
