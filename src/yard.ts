import * as T from 'three'
import type { WreckContacts } from './contacts.ts'

export type Point = [number, number, number]
// Build the plates, spars and fittings in the vessel's local coordinates.
// Only the large structural parts need contact triangles. Batch all detail
// into the same draw as the hull, including the painted and corroded areas.
export class Yard {
  vertices: number[] = []
  colors: number[] = []
  solid: number[] = []
  face(a: Point, b: Point, c: Point, tint: number, solid = true) {
    this.vertices.push(...a, ...b, ...c)
    if (solid) this.solid.push(...a, ...b, ...c)
    const { r, g, b: blue } = new T.Color(tint)
    for (let i = 0; i < 3; i++) this.colors.push(r, g, blue)
  }
  panel(a: Point, b: Point, c: Point, d: Point, tint: number, solid = true) {
    this.face(a, b, c, tint, solid)
    this.face(a, c, d, tint, solid)
  }
  part(shape: T.BufferGeometry, tint: number, center: Point, solid = false) {
    const p = shape.getAttribute('position')
    const vertex = (i: number): Point => {
      const j = shape.index ? shape.index.getX(i) : i
      return [p.getX(j) + center[0], p.getY(j) + center[1], p.getZ(j) + center[2]]
    }
    for (let i = 0; i < (shape.index?.count ?? p.count); i += 3) {
      this.face(vertex(i), vertex(i + 1), vertex(i + 2), tint, solid)
    }
  }
  box(
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    solid = false,
  ) {
    this.part(new T.BoxGeometry(w, h, d), tint, [x, y, z], solid)
  }
  rod(tint: number, a: Point, b: Point, r: number, solid = false) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const tube = new T.CylinderGeometry(r, r, v.length(), r > 0.12 ? 16 : 6)
    tube.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
    )
    this.part(tube, tint, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], solid)
  }
  scale(x: number, y: number, z: number) {
    for (const data of [this.vertices, this.solid])
      for (let i = 0; i < data.length; i += 3) {
        data[i] *= x
        data[i + 1] *= y
        data[i + 2] *= z
      }
  }
  // Loft cross-sections perpendicular to the spine, including the end caps.
  skin(
    sections: Point[][],
    color: (section: number, side: number) => number,
    omit?: (section: number, side: number) => boolean,
  ) {
    for (const [i, s] of sections.entries()) {
      for (let j = 0; j < s.length; j++) {
        const k = (j + 1) % s.length
        if (i && !omit?.(i, j))
          this.panel(sections[i - 1][j], sections[i - 1][k], s[k], s[j], color(i, j))
        if ((i === 0 || i === sections.length - 1) && j > 0 && k > 0)
          this.face(s[0], s[j], s[k], color(i, j))
      }
    }
  }
  meshGeometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    return g
  }
  finish(
    contacts: WreckContacts,
    site?: { x: number; y: number; z: number; yaw: number; list: number; grade?: number },
  ) {
    function place(g: T.BufferGeometry) {
      if (!site) return g
      const rotation = new T.Quaternion().setFromEuler(
        new T.Euler(Math.atan(site.grade ?? 0), site.yaw, site.list, 'YXZ'),
      )
      return g.applyQuaternion(rotation).translate(site.x, site.y, site.z)
    }
    const surface = new T.BufferGeometry()
    surface.setAttribute('position', new T.Float32BufferAttribute(this.solid, 3))
    contacts.add(place(surface))
    return place(this.meshGeometry())
  }
}
