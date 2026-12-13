import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { WaterUniforms } from './ocean'
import { connector, type Simulation } from './physics'

// Same chart order as the app, independent of the ESC pin order in the model.
const rotorNames = [
  'front_left_horizontal', 'front_right_horizontal',
  'front_left_vertical', 'front_right_vertical',
  'rear_left_vertical', 'rear_right_vertical',
  'rear_left_horizontal', 'rear_right_horizontal',
]

// The yellow jacket exits vertically through a gland on the centre rail.
function addFitting(model: THREE.Group) {
  const relief = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.007, 0.027, 12),
    new THREE.MeshStandardMaterial({ color: 0x18222b }))
  relief.position.copy(connector)
  relief.position.y -= 0.012
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.011, 0.006, 6),
    new THREE.MeshStandardMaterial({ color: 0x335671, roughness: 0.32 }))
  collar.position.copy(connector)
  collar.position.y -= 0.017
  model.add(collar)
  model.add(relief)
}

// Project the same wave pattern as the reef onto the unmodified app model.
// Use the water column as a broad reflection in metal and acrylic parts.
function underwater(material: THREE.MeshStandardMaterial, water: WaterUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, water)
    shader.fragmentShader = `
      uniform sampler2D swell;
      uniform float clock;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 p = cameraPosition - (vViewPosition * mat3(viewMatrix));
      vec2 uvWave = (p.xz + p.y * vec2(.48, .42) / .77) * .124;
      float caustic = texture2D(swell, uvWave + clock * vec2(.015, .005)).b;
      float surface = (reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix)).y;
      float sky = smoothstep(-.3, .9, surface);
      outgoingLight *= .67 + .68 * caustic;
      outgoingLight += vec3(.10,.28,.33) * sky * metalnessFactor * diffuseColor.rgb;
      if (diffuseColor.a < 1.) {
        float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
        diffuseColor.a += .54 * edge;
        outgoingLight += vec3(.2,.58,.63) * sky * edge;
      }
      #include <opaque_fragment>
    `)
  }
}

// Repeated fittings in the CAD export share geometry and material. Batch
// them in model space while preserving the eight independently moving hubs.
function batchFittings(model: THREE.Group, rotors: THREE.Object3D[]) {
  const groups = new Map<string, THREE.Mesh[]>()
  model.updateMatrixWorld()
  model.traverse(node => {
    if (!(node instanceof THREE.Mesh) || node.material.transparent) return
    for (let parent=node.parent; parent; parent=parent.parent) if (rotors.includes(parent)) return
    const key = node.geometry.uuid + node.material.uuid
    const batch = groups.get(key)
    if (batch) batch.push(node)
    else groups.set(key,[node])
  })
  const inverse = model.matrixWorld.clone().invert()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const mesh = new THREE.InstancedMesh(group[0].geometry, group[0].material, group.length)
    group.forEach((part,i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(inverse,part.matrixWorld))
      part.visible = false
    })
    model.add(mesh)
  }
}

export async function loadVehicle(scene: THREE.Scene, water: WaterUniforms) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: model } = await loader.loadAsync('/manafish.glb')
  // The app's GLB already uses metres, +Y up and -Z forward.
  model.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return
    for (const material of [child.material].flat()) {
      if (material instanceof THREE.MeshStandardMaterial) underwater(material, water)
      if (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) {
        material.transmission = 0
        material.opacity = 0.2
        material.transparent = true
        material.depthWrite = false
        material.roughness = 0.05
      }
    }
  })
  const rotors = rotorNames.map(name => model.getObjectByName('thruster_' + name + '_rotor')!)
  batchFittings(model,rotors)
  addFitting(model)
  scene.add(model)
  return (sim: Simulation, dt: number, pilot: boolean) => {
    model.visible = !pilot
    if (pilot) return
    model.position.copy(sim.position)
    model.quaternion.copy(sim.orientation)
    for (let i = 0; i < rotors.length; i++) {
      // Limit inter-frame rotation so the blades do not appear to reverse at low FPS.
      const radians = sim.thrusters[i] * (6000 / 60) * Math.PI * 2 * dt
      rotors[i].rotateY(THREE.MathUtils.clamp(radians, -0.92, 0.92))
    }
  }
}
