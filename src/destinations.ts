import * as T from 'three'
import type { WreckContacts } from './contacts.ts'
import { cabins, destinationSites } from './destinationSites.ts'
import { giantKelp, spruceGrove } from './destinationForest.ts'
import { basalt, iceCavern, quarry, winch } from './destinationGeology.ts'
import { bridge, cabin, estateCar, fishingBoat, hulk } from './harbour.ts'
import type { Yard } from './yard.ts'

// Use the same world-space geometry, proximity culling and contact grid as
// the original wrecks. Nothing here needs a per-frame scene traversal.
export function createDestinations(
  scene: T.Object3D,
  contacts: WreckContacts,
  mineral: T.Material,
  paint: T.Material,
  wreck: T.Material,
  crystal: T.Material,
  kelp: T.Material,
) {
  const meshes: T.Mesh[] = []
  for (const site of destinationSites) {
    const add = (geometry: T.BufferGeometry, material: T.Material) => {
      geometry.computeBoundingSphere()
      const mesh = new T.Mesh(geometry, material)
      mesh.name = site.id
      scene.add(mesh)
      meshes.push(mesh)
    }
    const place = (m: Yard, material: T.Material, x = 0, z = 0, yaw = 0, list = 0, h = 0) => {
      add(
        m.finish(contacts, { x: site.x + x, y: site.bed + h, z: site.z + z, yaw, list }),
        material,
      )
    }
    switch (site.id) {
      case 'rorbu':
        for (const c of cabins) place(cabin(c.paint), paint, c.x, c.z, c.yaw)
        place(fishingBoat(), wreck, -6.5, 7.5, -0.57, 0.16)
        break
      case 'bridge':
        place(bridge(), mineral)
        place(estateCar(), paint, 3.83, 0.48, 0.34, 0.035)
        break
      case 'marble':
        place(quarry(), mineral)
        place(winch(), wreck, -2, -3.7, 0.23)
        break
      case 'basalt':
        place(basalt(), mineral)
        break
      case 'ice':
        place(iceCavern(), crystal)
        break
      case 'lostforest':
        place(spruceGrove(site), paint)
        break
      case 'kelpwoods':
        add(giantKelp(site), kelp)
        break
      case 'graveyard':
        place(hulk(4, 39, 7.3), wreck, -8, -6, -0.13, -0.08, -0.46)
        place(hulk(8, 32, 6.4), wreck, 7.4, 6, 0.19, 0.11, -0.46)
        place(hulk(11, 24, 5.7), wreck, 17, -12, 0.92, -0.19, -0.46)
        place(hulk(29, 22, 5.3), wreck, -18, 10, -0.78, 0.16, -0.46)
        break
    }
  }
  return meshes
}
