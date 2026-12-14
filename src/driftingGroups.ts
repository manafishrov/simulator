import { Vector3, type InstancedMesh, type Object3D } from 'three'
import { floorAt, headland, nearWreck, randomSequence, rocks } from './terrain.ts'

function habitats() {
  const random = randomSequence(7254)
  const sites = []
  for (let i = -20; i <= 12; i++) {
    for (let j = -18; j <= 18; j++) {
      for (let layer = 0; layer < 4; layer++) {
        const x = 16 * i + 12 * random() - 6
        const z = 16 * j + 12 * random() - 6
        const y = -8 - 13 * layer - (layer ? 8 : 3) * random()
        if (y < floorAt(x, z) + 2 || nearWreck(x, z)) continue
        if (
          x > headland.x - 6 &&
          x < headland.x + headland.width + 6 &&
          z > headland.z - 6 &&
          z < headland.z + headland.depth + 6
        )
          continue
        const jellies = random() < 0.28
        const scale = 0.69 + random() * 0.37
        const radius = jellies ? 2.6 : 4.3 * scale
        let clear = true
        for (let k = 0; k < 8; k++) {
          const angle = (k * Math.PI) / 4
          if (floorAt(x + radius * Math.cos(angle), z + radius * Math.sin(angle)) > y - 2) {
            clear = false
            break
          }
        }
        if (clear)
          sites.push({
            position: new Vector3(x, y, z),
            jellies,
            scale,
            yaw: random() * Math.PI * 2,
            count: jellies ? 3 + Math.floor(5 * random()) : 24 + Math.floor(66 * random()),
          })
      }
    }
  }
  return sites.filter(({ position: p, scale, jellies }) => {
    const reach = jellies ? 2.6 : 4.3 * scale
    return !rocks.some(
      (r) =>
        Math.abs(r.x - p.x) < r.rx + reach &&
        Math.abs(r.z - p.z) < r.rz + reach &&
        r.y + r.ry > p.y - 1.7,
    )
  })
}

export const midwater = habitats()

export function driftingGroups(scene: Object3D, template: InstancedMesh, jellies: boolean) {
  const sites = midwater.filter((site) => site.jellies === jellies)
  const groups = Array.from({ length: 32 }, () => {
    const group = template.clone()
    group.instanceMatrix = template.instanceMatrix
    group.visible = false
    scene.add(group)
    return group
  })
  const last = new Vector3(Infinity, 0, 0)
  function update(eye: Vector3) {
    if (last.distanceToSquared(eye) < 4) return
    last.copy(eye)
    let i = 0
    for (const site of sites) {
      if (site.position.distanceToSquared(eye) > 24 ** 2) continue
      const group = groups[i++]
      group.position.copy(site.position)
      group.rotation.y = site.yaw
      group.scale.setScalar(site.scale)
      group.count = site.count
      group.visible = true
      if (i === groups.length) break
    }
    for (; i < groups.length; i++) groups[i].visible = false
  }
  return { groups, update }
}
