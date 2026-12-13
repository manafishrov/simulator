import { Box3, Triangle, Vector3, type BufferGeometry } from 'three'
import { ceiling, crown, heightAt, rocks } from './terrain.ts'

// The same metre grid serves sparse wreck triangles and the much larger
// outcrops. A cable node only needs the obstacles in its own cell.
function cell(x: number, z: number) { return Math.floor(x) + 1024*Math.floor(z) }
function index<T>(grid: Map<number,T[]>, item: T, left: number, right: number, front: number, back: number) {
  for (let x = Math.floor(left-.25); x <= right+.25; x++) {
    for (let z = Math.floor(front-.25); z <= back+.25; z++) {
      const key = cell(x,z)
      const bucket = grid.get(key)
      if (bucket) bucket.push(item)
      else grid.set(key,[item])
    }
  }
}
const reefs = new Map<number,typeof rocks>()
for (const r of rocks) index(reefs,r,r.x-r.rx,r.x+r.rx,r.z-r.rz,r.z+r.rz)
const empty: typeof rocks = []
export function nearbyRocks(p: Vector3) { return reefs.get(cell(p.x,p.z)) ?? empty }

export class WreckContacts {
  private grid = new Map<number,{face: Triangle, low: number, high: number}[]>()
  add(geometry: BufferGeometry) {
    const xyz = geometry.getAttribute('position')
    const bounds = new Box3()
    for (let i = 0; i < xyz.count; i += 3) {
      const face = new Triangle().setFromAttributeAndIndices(xyz,i,i+1,i+2)
      bounds.setFromPoints([face.a,face.b,face.c])
      index(this.grid,{face,low:bounds.min.y,high:bounds.max.y},bounds.min.x,bounds.max.x,bounds.min.z,bounds.max.z)
    }
  }
  collide(p: Vector3, radius: number, velocity?: Vector3) {
    const faces = this.grid.get(cell(p.x,p.z))
    if (!faces) return
    for (const {face,low,high} of faces) {
      if (p.y < low-radius || p.y > high+radius) continue
      const d = p.distanceTo(face.closestPointToPoint(p,point))
      if (d >= radius || !d) continue
      normal.subVectors(p,point).divideScalar(d)
      slide(p,normal,radius-d,velocity)
    }
  }
}

const normal = new Vector3(), point = new Vector3()
function slide(p: Vector3, n: Vector3, depth: number, velocity?: Vector3) {
  p.addScaledVector(n,depth)
  if (velocity) velocity.addScaledVector(n,-Math.min(0,n.dot(velocity)))
}

export function collideHeadland(p: Vector3, radius: number, velocity?: Vector3) {
  const { x, y, z } = p
  const bottom = heightAt(ceiling,x,z)
  if (!Number.isFinite(bottom)) return
  const top = heightAt(crown,x,z)
  if (top <= bottom || y < bottom - radius*15 || y > top + radius*15) return
  const above = y > (top+bottom)*.5
  const field = above ? crown : ceiling
  const dx = heightAt(field,x+.05,z) - heightAt(field,x-.05,z)
  const dz = heightAt(field,x,z+.05) - heightAt(field,x,z-.05)
  normal.set(Number.isFinite(dx) ? -dx*10 : 0,1,Number.isFinite(dz) ? -dz*10 : 0).normalize()
  if (!above) normal.negate()
  const gap = (y - (above ? top : bottom))*normal.y
  if (gap < radius) slide(p,normal,radius-gap,velocity)
}
