import * as T from 'three'
import type { WreckContacts } from './contacts.ts'
import { randomSequence, wrecks } from './terrain.ts'

type Point = [number, number, number]
const iron = 0x544237, oxide = 0x9b552c, timber = 0x846043, paint = 0xb5b69c
const dark = 0x182728, glass = 0x15363b, grey = 0x727c74

// Build the plates, spars and fittings in the vessel's local coordinates.
// Only the large structural parts need contact triangles. Batch all detail
// into the same draw as the hull, including the painted and corroded areas.
class Yard {
  vertices: number[] = []
  colors: number[] = []
  solid: number[] = []
  face(a: Point,b: Point,c: Point,tint: number,solid = true) {
    this.vertices.push(...a,...b,...c)
    if (solid) this.solid.push(...a,...b,...c)
    const { r,g,b: blue } = new T.Color(tint)
    for (let i=0; i<3; i++) this.colors.push(r,g,blue)
  }
  panel(a: Point,b: Point,c: Point,d: Point,tint: number,solid = true) {
    this.face(a,b,c,tint,solid)
    this.face(a,c,d,tint,solid)
  }
  part(shape: T.BufferGeometry, tint: number, center: Point, solid = false) {
    const p = shape.getAttribute('position')
    const vertex = (i: number): Point => {
      const j = shape.index ? shape.index.getX(i) : i
      return [p.getX(j)+center[0],p.getY(j)+center[1],p.getZ(j)+center[2]]
    }
    for (let i = 0; i < (shape.index?.count ?? p.count); i+=3) {
      this.face(vertex(i),vertex(i+1),vertex(i+2),tint,solid)
    }
  }
  box(tint: number, x: number,y: number,z: number,w: number,h: number,d: number,solid = false) {
    this.part(new T.BoxGeometry(w,h,d),tint,[x,y,z],solid)
  }
  rod(tint: number, a: Point, b: Point, r: number, solid = false) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const tube = new T.CylinderGeometry(r,r,v.length(),r > .12 ? 16 : 6)
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
    this.part(tube,tint,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],solid)
  }
  // Loft cross-sections perpendicular to the spine, including the end caps.
  skin(sections: Point[][], color: (section: number, side: number) => number) {
    for (const [i,s] of sections.entries()) {
      for (let j=0; j<s.length; j++) {
        const k = (j+1)%s.length
        if (i) this.panel(sections[i-1][j],sections[i-1][k],s[k],s[j],color(i,j))
        if ((i===0 || i===sections.length-1) && j>0 && k>0) this.face(s[0],s[j],s[k],color(i,j))
      }
    }
  }
  finish(site: typeof wrecks[number], contacts: WreckContacts) {
    const rotation = new T.Euler(0,site.yaw,site.list,'YXZ')
    function geometry(vertices: number[]) {
      const g = new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      g.applyQuaternion(new T.Quaternion().setFromEuler(rotation))
      return g.translate(site.x,site.y,site.z)
    }
    contacts.add(geometry(this.solid))
    const hull = geometry(this.vertices)
    hull.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    hull.computeVertexNormals()
    return hull
  }
}

function ship(site: typeof wrecks[number], tug: boolean) {
  const m = new Yard()
  const half = site.length/2, beam = site.beam/2
  const deck = tug ? 2.16 : 2.82
  const red = tug ? 0x3c4844 : 0x9e3821
  const widths = tug ? [.44,.79,.96,1,1,.98,.82,.56,.04] : [.74,.94,.99,1,1,.96,.79,.48,.025]
  const frames = widths.map((f,i) => {
    const z = half*(i/4-1), w = beam*f, h = deck + .42*(z/half)**2
    return { z,w,h }
  })
  m.skin(frames.map(({w,h,z}) => [
    [-w,h,z],[-w*.98,h-.24,z],[-w*.94,.99,z],[-w*.66,.24,z],[-w*.16,0,z],
    [w*.16,0,z],[w*.66,.24,z],[w*.94,.99,z],[w*.98,h-.24,z],[w,h,z],
  ]),(_,j) => j===9 ? timber : j===0 || j===8 ? paint : j===1 || j===7 ? red : iron)
  for (const side of [-1,1]) {
    for (let i=1; i<frames.length; i++) {
      const a = frames[i-1], b = frames[i]
      const at = (s: typeof a, y: number): Point => [side*s.w,s.h+y,s.z]
      m.rod(iron,at(a,0),at(b,0),.072)
      m.rod(iron,at(a,0),at(a,.65),.034)
      if (i !== (side > 0 ? 3 : 6)) {
        m.rod(iron,at(a,.65),at(b,.65),.033)
        m.rod(oxide,at(a,.34),at(b,.34),.015)
      }
      if (i>1 && i<7) {
        m.rod(dark,[side*a.w*.95,a.h-.58,a.z],[side*a.w,a.h-.58,a.z],.145)
        if (i%2 === 0) {
          m.part(new T.TorusGeometry(.31,.108,7,18).rotateY(Math.PI/2),dark,[side*(a.w+.066),a.h-.39,a.z])
          m.rod(timber,at(a,.3),[side*(a.w+.066),a.h-.24,a.z],.028)
        }
      }
    }
  }
  const z = tug ? 1 : 2.36, w = beam*.64, h = deck+(tug ? .38 : .7)
  m.box(grey,0,deck+.22,z-.26,2*w+.26,.73,3.85,true)
  m.box(paint,0,h+.62,z,2*w,1.42,2.65,true)
  m.box(iron,0,h+1.4,z,2*w+.35,.17,3.05,true)
  for (const side of [-1,1]) {
    for (let i=-1; i<=1; i++) {
      m.box(glass,w*side,h+.86,z+i*.78,.036,.63,.64)
      m.box(glass,i*w*.64,h+.86,z+1.33*side,w*.53,.65,.04)
    }
    m.rod(iron,[side*(w+.08),h-.24,z-1.44],[side*(w+.08),h+1.43,z-1.44],.047)
    for (const a of [-.16,.16]) {
      m.rod(iron,[side*.68+a,deck+.23,half*.73],[side*.68+a,deck+.58,half*.73],.088)
    }
  }
  // Broken rigging, a tow drum and the after hatch.
  m.rod(oxide,[-.91,deck+.62,-2.8],[.91,deck+.62,-2.8],.41,true)
  for (const s of [-1,1]) {
    m.rod(iron,[s*.79,deck+.62,-2.8],[s*.9,deck+.62,-2.8],.59)
    m.box(iron,s*.79,deck+.32,-2.8,.19,.57,.85)
  }
  m.box(dark,0,deck+.28,-4.97,1.8,.28,1.57,true)
  for (let j=-3; j<=3; j++) m.box(timber,.24*j,deck+.43,-4.97,.21,.06,1.56)
  if (tug) {
    m.rod(iron,[0,deck,-1.33],[.29,deck+3.64,-1.59],.49,true)
    m.rod(oxide,[.29,deck+3.6,-1.59],[.31,deck+3.91,-1.61],.52)
    m.rod(dark,[.31,deck+3.91,-1.61],[.33,deck+4.16,-1.63],.50)
    for (const s of [-1,1]) m.rod(iron,[s*1.6,deck+.03,-3.7],[s*.07,deck+1.87,-3.7],.095,true)
  } else {
    for (const s of [-1,1]) {
      m.rod(oxide,[s*1.96,deck,-4.2],[s*1.54,deck+3.47,-5.3],.113,true)
      m.rod(iron,[s*1.54,deck+3.47,-5.3],[s*1.85,deck,-2.4],.065)
      m.rod(iron,[s*1.54,deck+3.47,-5.3],[.4,h+3,z],.018)
    }
    m.rod(oxide,[-1.57,deck+3.47,-5.3],[1.57,deck+3.47,-5.3],.119,true)
  }
  m.rod(iron,[0,h+1.45,z],[.59,h+3.81,z-.56],.065,true)
  m.rod(grey,[-.69,h+2.98,z-.38],[1.49,h+2.98,z-.38],.043)
  m.rod(iron,[.59,h+3.81,z-.56],[0,deck+.55,half],.016)
  return m
}

// A boat-shaped stepped hull, high tapered wings with four radial engine
// nacelles and braced wing floats distinguish the Sunderland from a landplane.
function sunderland(site: typeof wrecks[number]) {
  const m = new Yard()
  const silver = 0xaeb4a8, green = 0x506458
  const stations = [[-13,.18,2.72,3.53],[-10,.59,2.13,3.87],[-6,1.02,1.28,4.02],
    [-2.4,1.42,.66,4.29],[-2.3,1.42,.1,4.29],[1,1.54,0,4.48],[5,1.52,.14,4.37],
    [8,1.4,.48,4.14],[10.65,1.21,.95,3.26],[12.34,.82,1.62,3.05],[13,.17,2.15,2.83]]
  m.skin(stations.map(([z,w,b,t]) => [
    [0,b,z],[-w,b+(t-b)*.24,z],[-w*.95,t-.66,z],[-w*.61,t-.14,z],[0,t,z],
    [w*.61,t-.14,z],[w*.95,t-.66,z],[w,b+(t-b)*.24,z],
  ]),(_,j)=> j===0 || j===7 ? iron : j===1 || j===6 ? silver : green)
  m.skin([[6.16,4.29,1.14],[6.87,4.91,1.22],[8.39,4.94,1.19],[9.32,4.05,1.11]].map(([z,y,w]) =>
    [[-w,3.68,z],[w,3.68,z],[w*.86,y,z],[-w*.86,y,z]]),()=>green)
  m.box(grey,0,4.94,7.66,2.19,.08,1.6)
  for (const s of [-1,1]) {
    for (let i=0; i<2; i++) {
      m.part(new T.BoxGeometry(.45,.84,.05).rotateX(-.79),glass,[s*(.25+i*.51),4.56,8.82])
      m.box(glass,s*1.14,4.57,7.28+i*.75,.08,.58,.67)
      m.rod(iron,[s*(.49+i*.52),4.96,8.38],[s*(.49+i*.52),4.18,9.2],.034)
    }
    for (let i=0; i<10; i++) {
      const z = -5.5+1.53*i, w = 1.53 - Math.max(0,-z-2)*.128 - Math.max(0,z-5)*.072
      m.rod(dark,[(w-.24)*s,2.8,z],[s*w,2.8,z],.215)
    }
    for (const tail of [false,true]) {
      const spread = tail ? 6.4 : site.beam/2
      m.skin([0,.36,.64,.91,.98,1].map(f => {
        const x = f*spread*s, y = (tail ? 3.57 : 3.88)+f*.45
        const z = (tail ? -10.84 : 2.36)-f*(tail ? .59 : 2.8)
        const chord = (tail ? 3.6 : 6.57)*(1-.54*f)*(f===1 ? .24 : 1)
        return [[x,y,z+chord*.5],[x,y+chord*.085,z+chord*.29],[x,y+chord*.079,z-.18*chord],
          [x,y,z-chord*.5],[x,y-chord*.066,z-.04*chord],[x,y-chord*.051,z+chord*.38]]
      }),(_,j)=> j < 3 ? green : grey)
    }
    for (const offset of [4.1,8.55]) {
      const x = offset*s, z = 6.02-offset*.23, y = 3.94
      m.rod(grey,[x,y,z-3.4],[x,y,z],.86,true)
      m.rod(iron,[x,y,z],[x,y,z+.28],.88)
      m.rod(dark,[x,y,z+.28],[x,y,z+.32],.72)
      for (let j=0; j<9; j++) {
        const angle = j*Math.PI*2/9
        m.rod(iron,[x,y,z+.34],[x+.61*Math.sin(angle),y+.61*Math.cos(angle),z+.34],.11)
      }
      m.rod(grey,[x,y,z+.3],[x,y,z+.83],.28)
      for (let i=0; i<3; i++) {
        if (s<0 && i===1 && offset>5) continue
        const a = 2.094*i+offset
        const blade = new T.SphereGeometry(1,8,6).scale(.149,.97,.063).rotateZ(-a)
        m.part(blade,iron,[x+.88*Math.sin(a),y+.88*Math.cos(a),z+.56])
      }
    }
    for (const v of [-1,1]) m.rod(grey,[s*13.2,4.16,v*1.06],[s*13.7,1.32,v*.74],.085,true)
    m.part(new T.SphereGeometry(1,14,8).scale(.48,.56,2.14),grey,[s*13.7,1.16,0],true)
  }
  m.skin([[-8,4.06],[-11.63,8.21],[-12.72,8.19],[-12.95,3.14]].map(([z,y]) =>
    [[-.13,3.2,z],[.13,3.2,z],[.09,y,z],[-.09,y,z]]),()=>green)
  return m
}

// Broken frames, ceiling planks and keelson. Boatbuilders used closely spaced
// double ribs on the schooner, and a much lighter frame on the merchantman.
function timbers(site: typeof wrecks[number]) {
  const m = new Yard(), rng = randomSequence(883)
  const { length, beam, id } = site
  const inverted = id === 'alpena'
  const frames = Math.floor(length/.63)
  const frame = (i: number, t: number): Point => {
    const u = 2*i/frames-1, w = Math.sqrt(Math.max(0,1-u*u))
    const y = (inverted ? 2.65*(1-t*t) : 1.92*t**4)*w
    return [beam*.5*t*w, .48+y, u*length*.5]
  }
  for (let i=0; i<frames; i++) {
    for (let k=-8; k<8; k++) {
      const a=k/8, b=a+.117
      const exposed = inverted ? i<6 && Math.abs(k)<5 : Math.abs(k)>4
      if (exposed || rng() < (inverted ? .06 : .17)) continue
      m.panel(frame(i,a),frame(i,b),frame(i+1,b),frame(i+1,a),rng()>.55 ? timber : 0x53392a)
    }
    for (const side of [-1,1]) {
      const end = rng()>.19 ? 4 : 3
      for (let k=0; k<end; k++) {
        m.rod(0x634331,frame(i,side*k/4),frame(i,side*(k+1)/4),.09,true)
      }
    }
  }
  if (inverted) {
    m.rod(iron,[0,1.46,-10.9],[0,1.46,-4],.16,true)
    for (let j=0;j<4;j++) {
      const a = j*Math.PI/2+.46
      m.part(new T.SphereGeometry(1,10,6).scale(.29,.72,.065).rotateY(.56).rotateZ(-a),
        0x867449,[.66*Math.sin(a),1.46+.66*Math.cos(a),-9.7],true)
    }
  } else {
    m.box(timber,0,.61,0,.43,.48,length*.95,true)
    if (id==='ishpeming') {
      for (const s of [-1,1]) m.box(0x634028,.24*s,1.36,0,.18,1.88,9.75,true)
      for (const z of [-15,-7,12]) m.box(0x462f20,0,.88,z,1.25,.36,1.38,true)
      for (let i=0;i<9;i++) m.box(iron,0,2.32,i-4,.68,.08,.09)
    }
  }
  return m
}

function cargo(site: typeof wrecks[number]) {
  const m = site.id==='kyrenia' ? timbers(site) : new Yard()
  const rng = randomSequence(734)
  if (site.id==='kyrenia') {
    const pottery = new T.LatheGeometry([[0,0],[.06,.09],[.21,.45],[.22,.53],[.09,.65],[.08,.79],
      [.11,.8],[.11,.84],[.063,.84],[.05,.68],[0,.6]].map(([x,y])=>new T.Vector2(x,y)),10)
    for (let i=0; i<98; i++) {
      const x=(i%7-3)*.45, z=(Math.floor(i/7)-7)*.52
      const y = .68+.23*rng()+.43*(1-Math.abs(x)/1.5)
      const tilt = rng()-.5
      const clay = [0xbc6638,0xd09c67,0x90502c][i%3]
      m.part(pottery.clone().rotateZ(tilt),clay,[x,y,z])
      for (const s of [-1,1]) {
        const handle = new T.TorusGeometry(.1,.022,4,8).scale(.83,1.43,1).translate(s*.139,.65,0)
        m.part(handle.rotateZ(tilt),clay,[x,y,z])
      }
    }
    m.box(0x713620,0,1.02,0,3,.76,7,true)
  } else {
    // The four flared corners of an oxhide ingot.
    const outline = new T.Shape()
    outline.moveTo(-.34,-.25)
    for (const [x,z] of [[0,-.17],[.34,-.25],[.26,0],[.34,.25],[0,.17],[-.34,.25],[-.26,0]]) outline.lineTo(x,z)
    const ingot = new T.ExtrudeGeometry(outline,{depth:.08,bevelEnabled:false}).rotateX(-Math.PI/2)
    for (let i=0;i<25;i++) {
      const x=(i%5-2)*.71, z=(Math.floor(i/5)-2)*.58
      for (let j=0; j<3+rng()*5; j++) {
        m.part(ingot.clone().rotateY(rng()*.27),j%2 ? 0x559785 : 0x84553a,[x,.31+j*.092,z],true)
      }
    }
  }
  return m
}

function steamer() {
  const m = new Yard()
  for (let i=-14; i<=14; i++) m.box(timber,0,.41,i,7.5-.018*i*i,.31,.35,true)
  for (const s of [-1,1]) {
    m.box(iron,s*1.2,.71,0,.31,.37,28,true)
    m.rod(oxide,[s*1.21,1.82,-3],[s*1.21,1.82,2.8],1.14,true)
    for (const z of [-2.8,-.8,1.2,2.8]) m.rod(iron,[s*1.21,1.82,z],[s*1.21,1.82,z+.1],1.18)
    for (let j=0;j<19;j++) {
      const a = j*2.4, r = .2+.16*Math.sqrt(j)
      const x = s*1.21+r*Math.cos(a), y = 1.82+r*Math.sin(a)
      m.rod(dark,[x,y,2.9],[x,y,2.94],.104)
    }
    // Only part of one paddle rim remains above the sediment.
    for (let j=0; j<10; j++) {
      const a = -.92+j*.31
      const point = (a:number):Point => [4.2+s*.62,1.27+Math.cos(a)*2.74,5+Math.sin(a)*2.74]
      m.rod(iron,[4.2+s*.62,1.27,5],point(a),.069,true)
      m.rod(oxide,point(a),point(a+.31),.081,true)
      const [,y,z]=point(a)
      if (s===1 && j%3) m.part(new T.BoxGeometry(1.38,.11,.42).rotateX(a),timber,[4.2,y,z])
    }
  }
  m.rod(iron,[-3,1.27,5],[5,1.27,5],.19,true)
  return m
}

function skeleton() {
  const m = new Yard(), bone = 0xe5d8b1
  for (let i=0;i<37;i++) {
    const t=i/37, x=.42*Math.sin(5*(t-.35)), z=2.94-i*.233
    const r=.216-.128*t, y=.365+.036*Math.sin(i*.53)
    m.rod(bone,[x,y,z],[x,y,z+.195],r,true)
    m.rod(bone,[x,y,z],[x,y+.2+2*r,z-.12],r*.38)
    if (i>=15) continue
    for (const s of [-1,1]) {
      const arc = (a:number):Point => [x+s*Math.sin(a)*(1.43-.046*i),y+(1-Math.cos(a))*(.63+s*.16+.08*Math.sin(i)),z-a*.13]
      for (let j=0;j<8;j++) m.rod(bone,arc(j*.33),arc(j*.33+.33),.05,true)
    }
  }
  m.part(new T.SphereGeometry(1,10,6).scale(.88,.59,.84),bone,[0,.81,3.82],true)
  for (const s of [-1,1]) {
    m.rod(bone,[s*.68,.85,3.77],[.09*s,.54,6.45],.159,true)
    m.rod(bone,[s*.79,.42,3.56],[s*1.01,.47,4.96],.105)
    m.rod(bone,[s*1.01,.47,4.96],[.14*s,.48,6.44],.094)
  }
  return m
}

function chimneys() {
  const m = new Yard(), rng = randomSequence(667)
  for (let i=0; i<39; i++) {
    const a = i*2.4, r = .39*Math.sqrt(i)
    const height = i ? (.52+rng())*(4-r) : 6.7
    const shape = new T.CylinderGeometry(.093,.34+rng()*.17,height,8,9,false)
    const p = shape.getAttribute('position')
    for (let j=0; j<p.count; j++) {
      const y = p.getY(j), noise = 1+.21*Math.sin(11*y+i)+.11*Math.sin(p.getZ(j)*42+y)
      p.setXYZ(j,p.getX(j)*noise+.14*Math.cos(y+i),y,p.getZ(j)*noise+.074*Math.sin(y*3))
    }
    m.part(shape,i%3 ? 0xe2d7b9 : 0xb89969,[r*Math.sin(a),height/2+.25,r*Math.cos(a)],true)
  }
  return m
}

function build(site: typeof wrecks[number]) {
  switch(site.id) {
    case 'sunderland': return sunderland(site)
    case 'kystbas': case 'kraft': return ship(site,site.id==='kraft')
    case 'alpena': case 'ishpeming': return timbers(site)
    case 'uluburun': case 'kyrenia': return cargo(site)
    case 'marine': return steamer()
    case 'whale': return skeleton()
    case 'vents': return chimneys()
  }
}

export function createWrecks(scene: T.Object3D, material: T.Material, contacts: WreckContacts, airframe = material) {
  const rng = randomSequence(122)
  return wrecks.map(site => {
    const yard = build(site)
    // Small encrustations follow the skin, clustered along seams and rails.
    const count = yard.solid.length/3
    for (let j=0; j<(site.length > 10 ? 165 : 18); j++) {
      const k = 3*Math.floor(rng()*count)
      const r = .025+rng()*.078
      yard.part(new T.IcosahedronGeometry(r,0),j%3 ? 0x80694a : 0xc5ad87,
        [yard.solid[k]+rng()*.18-.09,yard.solid[k+1]+rng()*.18-.09,yard.solid[k+2]+rng()*.18-.09])
    }
    const mesh = new T.Mesh(yard.finish(site,contacts),['sunderland','vents','whale','kyrenia','uluburun'].includes(site.id) ? airframe : material)
    mesh.geometry.computeBoundingSphere()
    mesh.name = site.name
    scene.add(mesh)
    return mesh
  })
}
