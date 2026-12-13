import { bathymetry, references } from './atlas.ts'

// Metres in the local dive site. The glacial shelf falls away north of the
// kelp channel, with a deeper trough under the eastern headland.
function smooth(t: number) {
  t = Math.max(0, Math.min(1, t))
  return t*t*(3 - 2*t)
}

function bed(x: number, z: number) {
  const shelf = smooth((-z - 5) / 41)
  const east = smooth((x - 9) / 31)
  const trench = smooth(1 - ((x - 64) / 22) ** 2 - ((z + 24) / 16) ** 2)
  const bank = x + 1.9 * Math.sin(z * .21)
  const sand = .33 * Math.sin(z * .41 + x * .14) + .22 * Math.sin(x * .77 + z * .16)
    + .08 * Math.cos(x * 1.31 - z * .52) + .55 * Math.sin(z * .11 - x * .21)
  const shelfFloor = -8.55 - 8.6*shelf + (1.1 - 1.1*Math.exp(-bank*bank*.024))*(1-east)
    - east*(7 - 6*shelf + 2*Math.sin(x*.14) + 1.3*Math.cos(z*.22)) - 7*trench + sand - bathymetry(x,z)
  // Drop-offs cut into the shelf. Feather their walls
  // into the surveyed relief, leaving a broad bottom for station keeping.
  const basin = (cx:number,cz:number,rx:number,rz:number) =>
    smooth((1-((x-cx)/rx)**2-((z-cz)/rz)**2)*1.32)
  const pit = Math.max(basin(-8,-204,72,84),basin(-221,24,55,51),
    basin(56,196,55,70),.67*basin(-6,-62,49,34))
  return shelfFloor + pit*(-96 + sand + 1.1*Math.sin(x*.23+z*.17) - shelfFloor)
}

const sites = [
  { id: 'kystbas', x: 3.8, z: -16.4, yaw: -.86, list: -.13, length: 15.21, beam: 5.15, range: 10 },
  { id: 'kraft', x: -99, z: -49, yaw: 1.1, list: .24, length: 14.27, beam: 3.95, range: 9 },
  { id: 'sunderland', x: -6, z: -55, yaw: -.18, list: -.039, length: 26.01, beam: 34.39, range: 20 },
  { id: 'kyrenia', x: 73, z: 103, yaw: .63, list: .04, length: 14, beam: 4.2, range: 9 },
  { id: 'ishpeming', x: -173, z: -26, yaw: .41, list: -.03, length: 47.85, beam: 7.92, range: 26 },
  { id: 'alpena', x: -17, z: -208, yaw: 1.24, list: .13, length: 21.8, beam: 5.18, range: 13 },
  { id: 'marine', x: -93, z: 146, yaw: -.88, list: -.04, length: 31, beam: 8.53, range: 18 },
  { id: 'uluburun', x: 40, z: -10, yaw: -.27, list: .02, length: 5, beam: 3.6, range: 3.5 },
  { id: 'whale', x: 84, z: 15, yaw: 1.36, list: -.06, length: 12, beam: 3, range: 7 },
  { id: 'vents', x: 63, z: -24, yaw: .12, list: 0, length: 5, beam: 4, range: 4 },
  { id: 'locomotives', x: -178, z: 75, yaw: -.76, list: -.04, length: 8, beam: 7, range: 6 },
  { id: 'aquarius', x: 81, z: -95, yaw: 1.12, list: 0, length: 14, beam: 7, range: 8 },
  { id: 'curon', x: -6, z: 166, yaw: .33, list: 0, length: 10, beam: 10, range: 7 },
  { id: 'alvin', x: -224, z: 24, yaw: .57, list: 0, length: 7, beam: 4, range: 5 },
  { id: 'heracleion', x: -91, z: -127, yaw: .39, list: -.045, length: 8, beam: 11, range: 7 },
] as const
export const wrecks = sites.map(s => ({ ...s, name: references[s.id][0], y: bed(s.x,s.z) - .32 }))

// Silt banks up to the buried keel. Blend out to the measured bed along
// the perimeter so a long wreck cannot hang in space over a canyon.
export function floorAt(x: number, z: number) {
  const y = bed(x,z)
  for (const s of wrecks) {
    const dx = x-s.x, dz = z-s.z
    if (Math.abs(dx) > s.range+4 || Math.abs(dz) > s.range+4) continue
    const across = Math.abs(dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw)) - s.beam*.5
    const along = Math.abs(dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw)) - s.length*.5
    const blend = smooth(1-Math.max(across,along)/4)
    if (blend) return y + (s.y + .32 - y)*blend
  }
  return y
}

// Research floats are visible from shallow water above the deeper sites.
// Keep their locations independent of where a dive begins.
export const surveyLines = [
  { top: [-13,-3.3,-189], base: [-14,-199] },
  { top: [-2,-7.8,-33], base: [-3,-40] },
  { top: [-217,-3,16], base: [-221,20] },
  { top: [81,-1.46,-95], base: [81,-95], height: 4.45 },
  { top: [69,-4,94], base: [70,99] },
] as const

export function nearWreck(x: number, z: number) {
  return wrecks.some(s => (s.x - x)**2 + (s.z - z)**2 < s.range**2)
}

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Radial weathering of the unit sphere before scaling to the rock ellipsoid.
export function rockRadius(x: number, y: number, z: number) {
  const relief = .069 * Math.sin(x * 7 + y * 2) * Math.sin(z * 8 - y * 4)
    + .041 * Math.cos(y * 17 + x * 5 + z * 3) + .028 * Math.sin(z * 19 + x * 14)
  // Erode into the contact surface. Even the highest ridges must stay
  // inside it so the lens can approach the reef without looking through it.
  return .955 + .045 * Math.tanh(18 * relief)
}

function outcrop(x: number, z: number, rx: number, ry: number, rz: number) {
  return { x, y: floorAt(x, z) + ry * 0.14, z, rx, ry, rz }
}

// The roof is a pair of triangulated height fields. Positive distances are
// inside a passage. A widening passage lifts the ceiling away from the bed.
const passages = [
  [12,-5, 38,-5, 4.4], [37,-5, 39,-5, 13],
  [39,-5, 55,-23, 5.6], [56,-24, 69,-25, 12],
  [39,-4, 53,16, 5.4], [53,16, 63,18, 12],
  [65,17, 82,-5, 5.8], [68,-24, 81,-5, 6.4],
  [80,-5, 84,-5, 12], [83,-6, 103,-9, 4.7], [104,-9, 106,-9, 11],
  [68,14, 83,16, 4.6], [81,15, 89,15, 10], [89,15, 104,-8, 5.6],
  [62,-26, 80,-36, 4.7], [80,-36, 94,-34, 8.5], [94,-34, 105,-10, 4.6],
]
export const skylights = [[87,16,2.4],[86,-35,2.1],[38,-8,2.6], [56,17,3.8], [64,14,1.6], [104,-10,3.2]]
export const headland = { x: 14, z: -50, width: 110, depth: 90, step: .5 }
const { x: west, z: north, width, depth, step } = headland
export const columns = width / step + 1, rows = depth / step + 1
export const ceiling = new Float32Array(columns * rows)
export const crown = new Float32Array(columns * rows)

for (let j = 0; j < rows; j++) {
  for (let i = 0; i < columns; i++) {
    const x = west + i*step, z = north + j*step
    let span = -Infinity
    for (const [a,b,c,d,r] of passages) {
      const u = c-a, v = d-b
      const t = Math.max(0, Math.min(1, ((x-a)*u + (z-b)*v) / (u*u + v*v)))
      span = Math.max(span, r - Math.hypot(x-a-u*t, z-b-v*t))
    }
    const rough = .52*Math.sin(.81*x+.4*z) + .49*Math.cos(.64*z-.35*x)
      + .21*Math.sin(2.1*x+1.32*z) + .12*Math.cos(4*z-x)
    const edge = Math.min(x-west, west+width-x, z-north, north+depth-z)
    const floor = floorAt(x,z)
    const top = -1.65 + rough*.52 + .46*Math.sin(x*.46+z*.23)
    const wall = smooth((span + 1.6 + rough) / 4.3)
    const roof = floor - 2 + wall * (-4.35 + rough*.82 - floor + 2)
    const rim = smooth(edge / (3 + .72*rough))
    const k = j*columns + i
    ceiling[k] = roof
    crown[k] = roof + rim*(top - roof)
    // A shaft has no solid rock through its centre. Both skins meet at
    // its weathered lip and the renderer leaves the open cells out.
    for (const [cx,cz,r] of skylights) {
      const aperture = Math.hypot(x-cx,z-cz) - r + .34*rough
      if (aperture > 1.2) continue
      ceiling[k] += (1 - smooth(aperture / 1.2)) * (top - roof)
      if (aperture <= 0) ceiling[k] = crown[k]
    }
  }
}

// Flowstone grows down from the roof along seams. Cut these folds directly
// into the collision field so the tether and the light see the same shape.
export const folds: number[][] = []
const calcite = randomSequence(1597)
for (const [x,z,spread,length] of [[86,-35,9,7],[57,16,10,3.4],[84,15,9,4],[39,-6,10,2.6],[102,-10,10,3.7]]) {
  for (let cluster=0;cluster<38;cluster++) {
    const angle=calcite()*6.28, d=spread*(.46+.54*calcite())
    const u=Math.round((x-west+Math.cos(angle)*d)/step)
    const v=Math.round((z-north+Math.sin(angle)*d)/step)
    const drop=length*(.18+.82*calcite()**2)
    const peak=ceiling[u+v*columns]
    if (peak < -6 || peak > -3) continue
    folds.push([west+u*step,peak,north+v*step,drop])
    for (let j=-3;j<=3;j++) for (let i=-3;i<=3;i++) {
      const k=u+i+(v+j)*columns
      if (crown[k]-ceiling[k]<1.1) continue
      const taper = Math.exp(-.96*Math.abs(i)-.59*Math.abs(j))
      ceiling[k]=Math.min(ceiling[k],peak-drop*taper)
    }
  }
}

// Interpolate on the same diagonal as the indexed triangles in the renderer.
export function heightAt(values: Float32Array, x: number, z: number) {
  const u = (x-west)/step, v = (z-north)/step
  if (u < 0 || v < 0 || u >= columns-1 || v >= rows-1) return -Infinity
  const i = Math.floor(u), j = Math.floor(v), k = i + columns*j
  const a = u-i, b = v-j
  return a+b <= 1 ? values[k]*(1-a-b) + values[k+1]*a + values[k+columns]*b
    : values[k+columns+1]*(a+b-1) + values[k+columns]*(1-a) + values[k+1]*(1-b)
}

export function shelter(x: number, y: number, z: number) {
  if (x < west || x >= west+width || z < north || z >= north+depth || y > -1) return 0
  return smooth((x-west)/12)*smooth((-1-y)/4)*smooth(heightAt(crown,x,z) - heightAt(ceiling,x,z))
}

function makeReef() {
  const reef = [
    outcrop(-4.6,-3.3,2.3,1.45,2.6), outcrop(4.5,-5.7,2.15,1.35,2.7),
    outcrop(-7.6,-7.8,3.5,4.3,3.2), outcrop(-9,-13,3.25,4.65,4.6),
    outcrop(-2.15,-2.55,.93,.87,.92), outcrop(2.7,-3.35,.96,1.33,1.2),
    outcrop(14,-11,3.8,6.5,3.6), outcrop(15,1,4.3,5.4,3.4),
  ]
  const random = randomSequence(4607)
  for (let i = 0; i < 300; i++) {
    const angle = random()*Math.PI*2, radius = 10 + 112*random()
    const x = radius*Math.cos(angle), z = radius*Math.sin(angle)
    if (nearWreck(x,z) || (x > 7 && z > -48 && z < 39) || (Math.abs(x) < 7 && z < 0)) continue
    const size = 1 + 3.1*random()
    reef.push(outcrop(x,z,size,size*(.5+random()),size*(.65+random()*.5)))
  }
  // Columns, scree, and broken spurs divide the galleries.
  for (const [x,z,h,r] of [[34,1,12,2.4],[44,-12,13,1.9],[60,-29,21,2.6],
    [67,-20,20,2.4],[59,22,15,1.7],[54,10,11,1.8],[80,-11,14,2.5],
    [84,0,16,3.2],[100,-14,12,1.7],[108,-5,15,2]]) {
    reef.push(outcrop(x,z,r,h,r*1.2))
  }
  for (let i=0; i<180; i++) {
    const x = 24 + random()*92, z = -38 + random()*68
    const gap = heightAt(ceiling,x,z) - floorAt(x,z)
    if (gap < 1 || gap > 9 || nearWreck(x,z)) continue
    const r = .45 + random()*1.8
    reef.push(outcrop(x,z,r,r*(.5+random()),r*1.3))
  }
  // Broken ridges run across the outer surveys.
  for (let i=0; i<1250; i++) {
    const x = random()*560-345, z = random()*694-347
    if (Math.hypot(x,z)<125 || nearWreck(x,z)) continue
    const r = .7+random()**2*4.3
    reef.push(outcrop(x,z,r,r*(.54+random()),r*(.6+random())))
  }
  // Reef walls at the canyon edge frame a clear approach to the rail wreck.
  for (const [x,z,r,h] of [[-181.9,84,2.55,5.3],[-174,84.4,2.22,2.61],[-183,80,2.2,4.12],
    [-170,75,2.19,3.75],[-166,71,1.91,2.5],[-1,171,1.7,5.4],[-10,156,2.6,6.1],
    [-84,-125,1.6,2.2],[-88,-135,2.1,2.33],[-10,-190,1.7,2.2],[-7,-201,2.15,3.8]]) {
    reef.push(outcrop(x,z,r,h,1.13*r))
  }
  // Submerged ridges break up the long sandy stretches. Scale the tallest
  // peaks to local depth, leaving at least three metres of water overhead.
  for (let i=0;i<210;i++) {
    const x=random()*338-229, z=random()*424-210
    const depth=-floorAt(x,z)
    if (depth<10 || depth>32 || (x>4 && z>-62 && z<52)) continue
    if (wrecks.some(s=>Math.hypot(x-s.x,z-s.z)<s.range+12)) continue
    const direction=random()*Math.PI*2
    const height=(depth-3)*(.38+.62*random())
    for(let j=-2;j<=2;j++) {
      const u=x+j*2.8*Math.cos(direction)+random(),v=z+j*2.8*Math.sin(direction)+random()
      const h=Math.min(height*(1-.27*Math.abs(j)), -floorAt(u,v)-3)
      if (h>1) reef.push(outcrop(u,v,1.6+random()*2,h/1.14,1.7+random()*2))
    }
  }
  return reef
}
export const rocks = makeReef()
