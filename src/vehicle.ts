import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { WaterUniforms } from './ocean'
import type { Simulation } from './physics'

// Same chart order as the app, independent of the ESC pin order in the model.
const rotorNames = [
  'front_left_horizontal', 'front_right_horizontal',
  'front_left_vertical', 'front_right_vertical',
  'rear_left_vertical', 'rear_right_vertical',
  'rear_left_horizontal', 'rear_right_horizontal',
]

// The blue connector is 15 mm behind the rear cap. Keep the strain relief
// parallel to the hull axis even when the tether is pulling across the beam.
function makeCable(scene: THREE.Scene, model: THREE.Group) {
  const relief = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.007, 0.027, 12),
    new THREE.MeshStandardMaterial({ color: 0x18222b }))
  relief.rotation.x = Math.PI / 2
  relief.position.set(0, 0.0233, 0.169)
  model.add(relief)

  const path = new THREE.CatmullRomCurve3()
  const sides = 8
  const rings = 144
  const tube = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(new Float32Array((rings + 1) * sides * 3), 3)
  const normal = new THREE.BufferAttribute(new Float32Array(position.array.length), 3)
  const indices = []
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j
      const b = i * sides + (j + 1) % sides
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  tube.setIndex(indices)
  tube.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage))
  tube.setAttribute('normal', normal.setUsage(THREE.DynamicDrawUsage))
  const cable = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({
    color: 0xffb51c, roughness: 0.52, emissive: 0x341200,
  }))
  cable.frustumCulled = false
  scene.add(cable)

  const point = new THREE.Vector3(), ahead = new THREE.Vector3()
  const tangent = new THREE.Vector3(), radial = new THREE.Vector3()
  const side = new THREE.Vector3(), up = new THREE.Vector3()
  const boot = new THREE.Vector3(), lead = new THREE.Vector3()
  const angles = Array.from({ length: sides }, (_, i) => i * Math.PI * 2 / sides)

  return (nodes: THREE.Vector3[]) => {
    boot.set(0, 0.0233, 0.179).applyQuaternion(model.quaternion).add(model.position)
    lead.set(0, 0.0233, 0.215).applyQuaternion(model.quaternion).add(model.position)
    path.points = [boot, lead, ...nodes.slice(1)]
    up.set(0, 1, 0)
    path.getPoint(0, point)
    // Transport each cross-section along the curve, reusing the buffers every frame.
    for (let i = 0; i <= rings; i++) {
      if (i < rings) {
        // Concentrate samples where the cable bends around the connector.
        const t = (i + 1) / rings
        path.getPoint(t * (0.18 + 0.82 * t), ahead)
        tangent.subVectors(ahead, point).normalize()
        side.crossVectors(up, tangent).normalize()
        up.crossVectors(tangent, side)
      }
      for (let j = 0; j < sides; j++) {
        const index = i * sides + j
        radial.copy(side).multiplyScalar(Math.cos(angles[j])).addScaledVector(up, Math.sin(angles[j]))
        normal.setXYZ(index, radial.x, radial.y, radial.z)
        radial.multiplyScalar(0.0045).add(point)
        position.setXYZ(index, radial.x, radial.y, radial.z)
      }
      point.copy(ahead)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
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
  const cable = makeCable(scene, model)
  const lamp = new THREE.SpotLight(0xe2f7ff, 32, 10, 0.52, 0.85, 2)
  scene.add(model, lamp, lamp.target)
  return (sim: Simulation, dt: number, pilot: boolean, lights: boolean) => {
    model.position.copy(sim.position)
    model.quaternion.copy(sim.orientation)
    model.visible = !pilot
    for (let i = 0; i < rotors.length; i++) {
      rotors[i].rotateY(sim.thrusters[i] * dt * 92)
    }
    cable(sim.tether)
    lamp.intensity = lights ? 32 : 0
    lamp.position.set(0, 0, -0.18).applyQuaternion(sim.orientation).add(sim.position)
    lamp.target.position.set(0, -0.26, -1.18).applyQuaternion(sim.orientation).add(sim.position)
  }
}
