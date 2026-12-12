import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { relics } from './terrain.ts'

// A discovery requires the camera to approach and face the object. Passing
// overhead or looking at the back of the ROV in chase view does not count.
function createLog() {
  const found = new Set<number>()
  const target = new T.Vector3()
  return {
    found,
    observe(camera: T.Camera) {
      for (const [i, site] of relics.entries()) {
        if (found.has(i)) continue
        target.set(site.x, site.y + .32, site.z)
        if (camera.position.distanceToSquared(target) > 2.8 ** 2) continue
        // Require the object to be framed on both portrait and landscape feeds.
        camera.updateMatrixWorld()
        target.project(camera)
        if (target.z >= -1 && target.z <= 1 && Math.hypot(target.x, target.y) < .55) {
          found.add(i)
          return site
        }
      }
    },
  }
}

// Small assemblages share a single draw call per object. Model space faces
// outward from the ledge, with the foot of each object at y = 0.
function artifact(index: number) {
  const parts: T.BufferGeometry[] = []
  const brass = 0xe99d35, dark = 0x102031, glass = 0x32ebe8, gold = 0xffcf27
  function part(g: T.BufferGeometry, tint: number, x: number, y: number, z: number) {
    g.deleteAttribute('uv')
    const geom = g.index ? g.toNonIndexed() : g
    const color = new T.Color(tint)
    const colors = new T.Float32BufferAttribute(new Float32Array(geom.getAttribute('position').count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    geom.setAttribute('color', colors)
    parts.push(geom.translate(x,y,z))
  }
  function oval(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    part(new T.SphereGeometry(1, 20, 14).scale(w,h,d), c, x,y,z)
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    part(new T.BoxGeometry(w,h,d), c, x,y,z)
  }
  if (index === 0) {
    // A rubber duck has brought its own snorkel.
    oval(gold, 0,.16,0, .24,.16,.31)
    oval(gold, 0,.37,.12, .186,.18,.18)
    oval(0xfe6821, 0,.326,.282, .115,.047,.11)
    box(dark,0,.406,.264,.3,.117,.06)
    for (const side of [-1,1]) {
      oval(0xffaf04,.198*side,.176,-.012,.069,.098,.167)
      oval(glass,.073*side,.412,.293,.057,.041,.014)
    }
    box(dark,.2,.46,.12,.031,.31,.031)
    box(0xff5723,.2,.63,.12,.043,.069,.043)
  } else if (index === 1) {
    // A submerged arcade cabinet with a tiny pixel fish.
    box(0x553491,0,.37,0,.46,.74,.36)
    box(dark,0,.492,.18,.44,.33,.04)
    box(0xfd56a6,0,.714,.19,.44,.071,.06)
    box(0x8e89c4,0,.311,.237,.47,.068,.21)
    box(dark,0,.14,.19,.28,.12,.04)
    box(brass,0,.14,.212,.094,.025,.01)
    box(dark,-.13,.396,.272,.022,.12,.022)
    oval(0xff345c,-.13,.455,.272,.046,.046,.046)
    for (const x of [.06,.15]) oval(gold,x,.344,.274,.034,.019,.034)
    const pixels = ['   ###  ', '# ##### ', '#### ## ', '# ##### ', '   ###  ']
    pixels.forEach((line,j) => [...line].forEach((cell,i) => {
      if (cell === '#') box(glass,(i-3)*.038,.51+(2-j)*.038,.214,.036,.036,.02)
    }))
  } else {
    oval(brass,0,.36,0,.285,.31,.28)
    part(new T.CylinderGeometry(.22,.35,.173,24),0x92532d,0,.088,0)
    oval(dark,0,.38,.232,.21,.21,.073)
    part(new T.TorusGeometry(.194,.029,8,32),gold,0,.38,.263)
    oval(glass,0,.38,.284,.164,.164,.04)
    for (const x of [-.078,0,.078]) box(brass,x,.38,.322,.016,.31,.018)
    for (const y of [.32,.44]) box(brass,0,y,.328,.32,.015,.018)
    for (const s of [-1,1]) oval(0xc56c32,.28*s,.37,0,.049,.125,.125)
    part(new T.TorusGeometry(.069,.018,8,20),brass,0,.677,0)
  }
  return new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({ vertexColors: true }))
}

export function createRelics(scene: T.Scene, discover: (name: string, count: number) => void) {
  const log = createLog()
  const objects = relics.map((site, i) => {
    const model = artifact(i)
    model.position.set(site.x, site.y, site.z)
    model.rotation.y = i === 1 ? -.66 : .57
    scene.add(model)
    return model
  })
  return (time: number, camera: T.Camera, onboard: boolean) => {
    const site = onboard && log.observe(camera)
    if (site) discover(site.name, log.found.size)
    objects.forEach((object,i) => {
      const pos = relics[i]
      object.visible = camera.position.distanceToSquared(object.position) < 280
      if (log.found.has(i)) {
        object.position.y = pos.y + .16 + .08*Math.sin(time*2.7)
        object.rotation.y = Math.atan2(camera.position.x-pos.x,camera.position.z-pos.z)
        object.material.emissive.setHex(0x382005)
      }
    })
    return log.found.size
  }
}
