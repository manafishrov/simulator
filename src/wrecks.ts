import surveyHulls from './surveyHulls.json' with { type: 'json' }
import { deckhouses } from './interiors.ts'
import * as T from 'three'
import type { WreckContacts } from './contacts.ts'
import { randomSequence, wrecks } from './terrain.ts'
import { Yard, type Point } from './yard.ts'
import { blucher, oriskany, titanic } from './largeWrecks.ts'
import { gomphothere, locomotives, reefBase, campanile, submersible, temple } from './sites.ts'

const iron = 0x544237, oxide = 0x9b552c, timber = 0x846043, paint = 0xb5b69c
const dark = 0x182728, grey = 0x727c74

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
  const z = tug ? 1 : 2.36, h = deck+1.13
  deckhouses(m,tug ? 'kraft' : 'kystbas')
  for (const side of [-1,1]) {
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
    [-2.4,1.42,.66,4.29],[-2.3,1.42,.1,4.29],[1,1.54,0,4.48],[5.42,1.52,.14,4.37]]
  m.skin(stations.map(([z,w,b,t]) => [
    [0,b,z],[-w,b+(t-b)*.24,z],[-w*.95,t-.66,z],[-w*.61,t-.14,z],[0,t,z],
    [w*.61,t-.14,z],[w*.95,t-.66,z],[w,b+(t-b)*.24,z],
  ]),(_,j)=> j===0 || j===7 ? iron : j===1 || j===6 ? silver : green)
  for (const s of [-1,1]) {
    for (let i=0; i<7; i++) {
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
    // The cargo broke loose as the planking came apart. Taper the stack
    // toward the spill, leaving ribs and sections of cedar exposed.
    for(let i=-6;i<=6;i++){
      const z=i*.54, span=2.26-.021*i*i
      for(const s of [-1,1]){
        const a:Point=[0,.39,z], b:Point=[s*span,.48,z+.08]
        m.rod(timber,a,b,.074,true)
        if(rng()>.29) m.rod(0x674629,b,[s*(span+.18),.73+rng()*.89,z+.17],.068,true)
      }
    }
    for(const s of [-1,1]) {
      for(let i=0;i<3;i++) m.box(0x5c3c26,s*(1.6+.13*i),.48+.084*i,-1.38,.23,.11,3.43,true)
    }
    for (let i=0;i<25;i++) {
      const x=(i%5-2)*.71, z=(Math.floor(i/5)-2)*.58
      const height = Math.max(1,Math.round(8-2.7*Math.hypot(x-.27,z+.5)+2*rng()))
      for (let j=0; j<height; j++) {
        const slip=.025*j*(1+z)
        m.part(ingot.clone().rotateY(rng()*.47),j%2 ? 0x559785 : 0x84553a,[x+slip,.45+j*.092,z],true)
      }
    }
    // A line of stone anchors, brilliant blue glass ingots and two
    // handled jars distinguish the cargo even under a narrow light.
    for(let i=0;i<4;i++){
      const x=-1.41+i*.82
      const stone=new T.Shape()
      stone.moveTo(-.36,0); stone.lineTo(.36,0); stone.lineTo(.19,.85); stone.lineTo(-.17,.85); stone.closePath()
      const hole=new T.Path()
      hole.absarc(0,.64,.092,0,Math.PI*2,false)
      stone.holes.push(hole)
      m.part(new T.ExtrudeGeometry(stone,{depth:.17,bevelThickness:.014,bevelSize:.016,bevelSegments:1}).rotateX(i===2?-.4:-1.25),0xb59971,[x,.43,-2.36],true)
    }
    const jar=new T.LatheGeometry([[0,0],[.15,.075],[.276,.39],[.25,.58],[.11,.73],[.12,.88],[.075,.87],[.063,.69],[0,.54]].map(([x,y])=>new T.Vector2(x,y)),18)
    for(const s of [-1,1]){
      m.part(jar.clone(),0xcc854b,[s*1.22,.38,2.41],true)
      for(const k of [-1,1]) m.part(new T.TorusGeometry(.115,.022,6,12).scale(.82,1.4,1),0xb87345,[s*1.22+k*.175,1.02,2.41])
    }
    for(let i=0;i<13;i++){
      const x=(i%4-1.5)*.34,z=1.72+.31*(Math.floor(i/4)%3)
      m.part(new T.CylinderGeometry(.157,.12,.095,12).rotateZ(rng()*.19),i%3?0x167498:0x19599b,[x,.42+Math.floor(i/12)*.1,z],true)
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
  // Tufts of bone-eating worms colonise the exposed vertebrae.
  const rng=randomSequence(354)
  for(let i=0;i<114;i++){
    const j=Math.floor(rng()*34), t=j/37
    const x=.42*Math.sin(5*(t-.35))+.21*(rng()-.5), z=3.02-j*.233
    const y=.32+.036*Math.sin(j*.53)+.216-.128*t
    const tip:Point=[x+rng()*.052,y+.048+rng()*.089,z+.05]
    m.rod(0xbf8863,[x,y,z],tip,.012)
    m.part(new T.ConeGeometry(.026,.066,5).rotateX(Math.PI),i%2?0xc33934:0xf07757,tip)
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
  // Pale terraces and orange microbial films around the vent field.
  for(let j=0;j<48;j++){
    const a=2.4*j, r=1.7+1.92*rng()
    const t=rng(), x=r*Math.cos(a), z=r*Math.sin(a)
    const h=.21+.87*(3.7-r)
    for(let k=0;k<3;k++){
      m.part(new T.IcosahedronGeometry(1,1).scale(.52-.09*k,.24,.39-.04*k).rotateY(a+k*.37),
        k===2?(t>.56?0xe39847:0xf1edcd):0x957d62,[x,h*(k+1)*.29+.16,z],k===1)
    }
  }
  return m
}

// The San Andrés canoe is short and broad, hollowed from one log.
function dugout() {
  const m = new Yard()
  const sections: Point[][] = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 12 - 1, z = t * .8
    const w = .4 * (1 - .45 * t ** 4)
    const rim = .66 + .078 * t ** 4 + .014 * Math.sin(13*t)
    const h = .28 + .21 * t ** 6
    const bed = Math.min(rim - .006, h + .087 + .3 * t ** 10)
    sections.push([[-w,rim,z],[-w*.94,h+.13,z],[-w*.61,h,z],[w*.61,h,z],[w*.94,h+.13,z],
      [w,rim,z],[w-.06,rim-.019,z],[w*.61,bed,z],[-w*.61,bed,z],[-w+.06,rim-.019,z]])
  }
  m.skin(sections,(i,j) => j===5 || j===9 ? 0xa57246 : j===7 ? 0x50341f : i%3 ? 0x77462a : 0x70462b)
  for (const side of [-1,1]) for (let i=0;i<5;i++) {
    const x = side*(.131+.015*i)
    m.rod(0x382719,[x,.38,-.32],[x+.011,.385,.26+i*.05],.005)
  }
  // Two worn paddles, a broken blade and the remains of the landing.
  for (const s of [-1,1]) {
    m.rod(timber,[s*.57,.46,-.73],[s*.82,.4,.68],.026,true)
    m.part(new T.SphereGeometry(1,10,5).scale(.117,.03,.29).rotateY(s*.2),0xa66128,[s*.83,.4,.72])
    m.rod(0x644029,[s*1.34,.21,-.92],[s*1.39,1.25,-.78],.093,true)
  }
  for(let j=0;j<5;j++) m.part(new T.BoxGeometry(2.87,.079,.21).rotateY(.035*j),j%2?0x573627:0x775439,[.04*j,.68,-1.13-.267*j],true)
  return m
}

function build(site: typeof wrecks[number]) {
  switch(site.id) {
    case 'thunderhawk': return new Yard()
    case 'titanic': return titanic()
    case 'blucher': return blucher()
    case 'oriskany': return oriskany()
    case 'sunderland': return sunderland(site)
    case 'kystbas': case 'kraft': return ship(site,site.id==='kraft')
    case 'alpena': case 'ishpeming': return timbers(site)
    case 'uluburun': case 'kyrenia': return cargo(site)
    case 'marine': return steamer()
    case 'whale': return skeleton()
    case 'vents': return chimneys()
    case 'locomotives': return locomotives()
    case 'aquarius': return reefBase()
    case 'curon': return campanile()
    case 'canoe': return dugout()
    case 'fossil': return gomphothere()
    case 'alvin': return submersible()
    case 'heracleion': return temple()
  }
}

export function createWrecks(scene: T.Object3D, material: T.Material, contacts: WreckContacts, airframe = material, mineral = airframe) {
  const rng = randomSequence(122)
  return wrecks.map(site => {
    const yard = build(site)
    // Small encrustations follow the skin, clustered along seams and rails.
    const count = yard.solid.length/3
    for (let j=0; count && j<(site.id === 'canoe' ? 0 : site.length > 10 ? 165 : 18); j++) {
      const k = 3*Math.floor(rng()*count)
      const r = .025+rng()*.078
      if (yard.solid[k+1]+site.y > 0) continue
      yard.part(new T.IcosahedronGeometry(r,0),j%3 ? 0x80694a : 0xc5ad87,
        [yard.solid[k]+rng()*.18-.09,yard.solid[k+1]+rng()*.18-.09,yard.solid[k+2]+rng()*.18-.09])
    }
    const finish = ['vents','whale','fossil','curon','heracleion'].includes(site.id) ? mineral
      : ['sunderland','alvin','aquarius','canoe','kyrenia','uluburun'].includes(site.id) ? airframe : material
    const surveyStart = yard.vertices.length/3
    const survey = site.id==='sunderland' ? surveyHulls.sund : site.id==='thunderhawk' ? surveyHulls.th : undefined
    if(survey) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(survey.p,3))
      g.setIndex(survey.i)
      yard.part(g.scale(.001,.001,.001),0x817864,[0,0,0],true)
    }
    const mesh = new T.Mesh(yard.finish(contacts,site),finish)
    mesh.userData.surveyStart=surveyStart
    mesh.geometry.computeBoundingBox()
    mesh.geometry.computeBoundingSphere()
    mesh.name = site.name
    scene.add(mesh)
    return mesh
  })
}
