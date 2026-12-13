import * as T from 'three'
import { randomSequence } from './terrain.ts'
import { Yard, type Point } from './yard.ts'

const rust = 0xa4562b, iron = 0x594737, dark = 0x182222, deck = 0x857155
const steel = 0x657470, paint = 0xb8b9a1, glass = 0x183034
const sides = [-1, 1]

// A shortened bow section. The forecastle rises above the well deck,
// with the fallen mast reaching back towards the torn promenade.
export function titanic() {
  const m = new Yard(), random = randomSequence(1912)
  const frames = [
    [-21, 4.9, 3.1], [-17, 5.2, 4.3], [-10, 5.2, 4.9], [-3, 5, 4.9],
    [2, 4.8, 4.9], [7, 4.3, 5.1], [11, 3.7, 5.4], [15, 2.7, 5.65],
    [18, 1.6, 5.9], [20, .71, 6.04], [21.4, .08, 6.15],
  ]
  m.skin(frames.map(([z,w,h]) => [
    [-w,h,z],[-w,h-.28,z],[-.94*w,1.1,z],[-.75*w,-.4,z-.7],
    [.75*w,-.4,z-.7],[.94*w,1.1,z],[w,h-.28,z],[w,h,z],
  ]), (_,j) => j===7 ? deck : j===1 || j===5 ? 0x493c33 : rust)
  for (const s of sides) {
    for (let i=1; i<frames.length; i++) {
      const [z,w,h]=frames[i], [a,b,c]=frames[i-1]
      const at = (t:number, lift:number):Point => [s*(b+(w-b)*t),c+(h-c)*t+lift,a+(z-a)*t]
      const n=Math.ceil((z-a)/.8)
      for (let j=0;j<n;j++) {
        const t=j/n
        if (i>4 && (j!==2 || i>7)) {
          m.rod(iron,at(t,0),at(t,.47),.024)
          for (const y of [.22,.47]) m.rod(rust,at(t,y),at((j+1)/n,y),.022)
        }
        const [x,y,u]=at(t,-.73)
        if (i<8) m.rod(dark,[x-s*.16,y,u],[x+s*.02,y,u],.108)
        // Iron oxide hangs in uneven fringes below deck seams.
        for (let k=0;k<3;k++) {
          const [px,py,pz]=at(t+random()/n,-.13)
          const length=.12+random()**3*1.6
          m.part(new T.ConeGeometry(.036+random()*.072,length,5).rotateX(Math.PI),
            random()<.5 ? rust : iron,[px,py-length*.5,pz])
        }
      }
    }
    for (const z of [9,12.6,16]) {
      const x=s*(z===16?1.38:2.21), y=5.36+.071*(z-9)
      m.rod(iron,[x,y-.25,z],[x,y+.49,z],.28,true)
      m.rod(rust,[x,y+.49,z],[x,y+.58,z],.37)
    }
    for (let j=0;j<6;j++) {
      const z=-21-random()*2.6
      m.rod(iron,[s*(4-j*.5),3.3,-20],[s*(4.8-j*.5),random()*2,z],.12,true)
    }
  }
  for (const z of [1.7,8.5]) {
    m.box(iron,0,5.16,z,3.3,.6,2.3,true)
    m.box(dark,0,5.47,z,2.98,.04,2)
  }
  for (let i=0;i<3;i++) {
    const w=9-i*.74, y=5.42+i*1.04, z=-11-i*1.3
    m.box(iron,0,y,z,w,.94,10,true)
    m.box(rust,0,y+.52,z,w+.36,.12,10.4,true)
    for (let j=-4;j<=4;j++) m.box(dark,j*.78,y+.06,z+5.02,.58,.49,.05)
    for (const s of sides) for(let j=-5;j<=5;j++)
      m.box(dark,s*w*.5,y+.06,z+j*.84,.045,.52,.59)
  }
  m.rod(iron,[.3,5.1,5.2],[-2.8,8.5,-11],.21,true)
  m.rod(rust,[-3.65,6.92,-3.82],[1.12,6.86,-4.65],.085)
  m.part(new T.TorusGeometry(.63,.09,6,16).rotateX(Math.PI/2),rust,[-1.12,6.67,-2.4])
  return m
}

// A reef-scale interpretation of the retired carrier, with an angled deck,
// open galleries, an offset island and the remains of its deck markings.
export function oriskany() {
  const m = new Yard()
  const frames = [
    [-31,3.25,-5,5],[-26,4.2,-6.4,5.6],[-13,4.6,-7.4,6.1],
    [1,4.65,-7.7,6.8],[10,4.3,-7.4,6.25],[17,3.75,-5.1,5.3],
    [26,2.25,-4.4,4.4],[31,.18,-3.7,3.7],
  ]
  m.skin(frames.map(([z,w])=>[
    [-w,3.4,z],[-w*.94,1.1,z],[-w*.63,-.2,z],[w*.63,-.2,z],[w*.94,1.1,z],[w,3.4,z],
  ]),(_,j)=>j===5?dark:j===0||j===4?steel:iron)
  m.skin(frames.map(([z,,a,b])=>[
    [a,5.75,z],[a,5.35,z],[b,5.35,z],[b,5.75,z],
  ]),(_,j)=>j===3?0x44504c:steel)
  for (const s of sides) {
    for (let i=1;i<frames.length;i++) {
      const [z,w,l,r]=frames[i], [a,,b,c]=frames[i-1]
      const x=s===1?r:l
      m.rod(iron,[s===1?c:b,5.62,a],[x,5.62,z],.092)
      m.rod(steel,[s*w*.77,3.32,z],[x*.96,5.39,z],.13,true)
    }
    for (let j=-9;j<=9;j++) {
      const z=j*3, x=s*(Math.abs(z)>18?2.27:3.76)
      m.box(steel,x,4.34,z,.31,2.1,.36,true)
      if (j%4!==1) m.box(steel,x,4.94,z,.22,.8,3)
    }
    for (let j=-7;j<=7;j++) {
      const z=j*3.6, x= -.087*z - .52 + s*1.66
      m.part(new T.BoxGeometry(.086,.019,3.46).rotateY(-.087),paint,[x,5.76,z])
    }
  }
  for(let j=-8;j<=8;j++) {
    const z=3.15*j
    m.part(new T.BoxGeometry(.16,.02,1.74).rotateY(-.087),0xe2b651,[-.087*z-.52,5.76,z])
  }
  // Worn deck numerals at the bow, cut from the same painted steel.
  for (const z of [27.2,28.5,29.8]) m.box(paint,-.87,5.774,z,1.23,.025,.26)
  m.box(paint,-.38,5.772,28.5,.25,.024,2.6)
  m.box(paint,.91,5.774,28.5,1.44,.025,.26)
  m.box(paint,.31,5.772,29.16,.25,.024,1.59)
  m.box(paint,1.34,5.772,28.5,.25,.024,2.86)
  for (const z of [-22,16]) {
    m.box(iron,1.55,5.77,z,3.2,.06,4.7)
    m.box(steel,1.55,5.81,z,3.02,.04,4.52)
  }
  m.box(steel,4.6,7.15,2,2.25,2.85,9,true)
  for (let j=0;j<3;j++) {
    const y=8.9+j*.85, z=3.2-j*.38
    m.box(steel,4.52,y,z,2.26,.82,5.2,true)
    m.box(paint,4.52,y+.41,z,2.88,.1,5.85,true)
    for(const s of sides){
      for(let k=-3;k<=3;k++)m.box(glass,4.52+1.14*s,y+.06,z+k*.68,.04,.42,.52)
      for(let k=-1;k<=1;k++)m.box(glass,4.52+k*.62,y+.06,z+s*2.61,.48,.42,.05)
    }
  }
  m.box(iron,4.55,9.8,-1.12,1.64,2.9,1.9,true)
  m.box(dark,4.55,11.28,-1.12,1.41,.09,1.62)
  for(let i=0;i<9;i++) {
    const z=-26+i*5.5
    m.rod(rust,[-4.4,3.35,z],[-5.5,5.34,z+.6],.084)
    m.rod(iron,[-4.4,3.35,z],[-5.5,5.34,z-.6],.084)
  }
  return m
}
