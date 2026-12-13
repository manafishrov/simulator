import { Vector3 } from 'three'
import type { WreckContacts } from './contacts.ts'

// The free span moves with the water. Under a solid overhead, pay line
// through the last clear approach instead of dragging that span through
// the roof. Bends are ordered from the opening towards the vehicle.
export class Fairlead {
  readonly end = new Vector3()
  private readonly previous = new Vector3()
  private readonly up = new Vector3()
  private readonly bends: Vector3[] = []
  private readonly approach = new Vector3()
  private readonly check = new Vector3()
  private readonly lastCheck = new Vector3()
  length = 0
  path: Vector3[] = []
  get threaded() {
    return this.bends.length > 0
  }
  get next() {
    return this.bends.at(-1)!
  }

  reset(nodes: Vector3[]) {
    this.end.copy(nodes[0])
    this.previous.copy(this.end)
    this.approach.copy(this.end)
    this.lastCheck.copy(this.end)
    this.bends.length = this.length = 0
    this.path = nodes
  }

  update(nodes: Vector3[], contacts: WreckContacts) {
    const { end, bends, previous, approach, up } = this
    up.set(end.x, 0.5, end.z)
    const covered = contacts.crosses(end, up)
    if (!covered && !this.threaded) {
      // Leave a little room for the line to turn up outside the lintel.
      if (approach.distanceToSquared(end) > 0.09 || contacts.crosses(approach, end))
        approach.copy(previous)
      nodes[0].copy(end)
      previous.copy(end)
      return
    }
    let changed = false
    if (!this.threaded) {
      if (contacts.crosses(approach, previous)) approach.copy(previous)
      nodes[0].copy(approach)
      bends.push(nodes[0])
      changed = true
    }
    // A new chord through the next window may look clear even though
    // sweeping the old line onto it would cut through a mullion.
    if (bends.length > 1 && this.lastCheck.distanceToSquared(end) > 0.0025) {
      this.lastCheck.copy(end)
      while (bends.length > 1 && this.canStraighten(bends[bends.length - 2], this.next, contacts)) {
        bends.pop()
        changed = true
      }
    }
    if (contacts.crosses(end, this.next) && this.next.distanceToSquared(previous) > 1e-9) {
      bends.push(previous.clone())
      changed = true
    }

    // A different window may give a clear vertical view but leave the
    // line through two frames. Release only when it can lift clear.
    if (!covered && bends.length === 1 && this.canLift(contacts)) {
      bends.pop()
      changed = true
      approach.copy(end)
      nodes[0].copy(end)
    }
    if (changed) {
      this.path = this.threaded ? [end, ...bends.slice(1).reverse(), ...nodes] : nodes
    }
    this.length = 0
    for (let i = 0; i < bends.length; i++) this.length += bends[i].distanceTo(bends[i + 1] ?? end)
    previous.copy(end)
  }

  private canLift(contacts: WreckContacts) {
    const { end, approach, check, up } = this
    if (contacts.crosses(end, check.set(approach.x, 0.5, approach.z))) return false
    const steps = Math.ceil(Math.hypot(end.x - approach.x, end.z - approach.z) / 0.12)
    for (let i = 1; i < steps; i++) {
      check.lerpVectors(end, approach, i / steps)
      if (contacts.crosses(check, up.copy(check).setY(0.5))) return false
    }
    return true
  }

  private canStraighten(fixed: Vector3, bend: Vector3, contacts: WreckContacts) {
    const { end, check } = this
    if (contacts.crosses(fixed, end)) return false
    // Sweep the shorter leg, starting at the bend. Five centimetres is
    // less than the thickness of the narrowest window post.
    const short = end.distanceToSquared(bend) < fixed.distanceToSquared(bend) ? end : fixed
    const far = short === end ? fixed : end
    const steps = Math.ceil(short.distanceTo(bend) / 0.05)
    for (let i = 1; i < steps; i++) {
      if (contacts.crosses(far, check.lerpVectors(bend, short, i / steps))) return false
    }
    return true
  }
}
