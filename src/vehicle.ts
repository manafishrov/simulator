import * as THREE from 'three'
import { applyPrintMaterials, applyModelAppearance } from './rovModel/printMaterial'
import type { Profile } from './profile'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { WaterUniforms } from './ocean'
import { connector, type Simulation } from './physics'

// Same chart order as the app, independent of the ESC pin order in the model.
const rotorNames = [
  'front_left_horizontal',
  'front_right_horizontal',
  'front_left_vertical',
  'front_right_vertical',
  'rear_left_vertical',
  'rear_right_vertical',
  'rear_left_horizontal',
  'rear_right_horizontal',
]

// The yellow jacket exits vertically through a gland on the centre rail.
function addFitting(model: THREE.Group) {
  const relief = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0048, 0.007, 0.027, 12),
    new THREE.MeshStandardMaterial({ color: 0x18222b }),
  )
  relief.position.copy(connector)
  relief.position.y -= 0.012
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0105, 0.011, 0.006, 6),
    new THREE.MeshStandardMaterial({ color: 0x335671, roughness: 0.32 }),
  )
  collar.position.copy(connector)
  collar.position.y -= 0.017
  model.add(collar)
  model.add(relief)
}

// Project the same wave pattern as the reef onto the unmodified app model.
// Use the water column as a broad reflection in metal and acrylic parts.
function underwater(material: THREE.MeshStandardMaterial, water: WaterUniforms, port: THREE.Vector4) {
  const print = material.onBeforeCompile.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    print(shader, renderer)
    Object.assign(shader.uniforms, water, { port: { value: port } })
    shader.fragmentShader =
      `
      uniform sampler2D swell;
      uniform vec4 port;
      uniform vec3 hull;
      uniform float clock;
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p = cameraPosition - (vViewPosition * mat3(viewMatrix));
      // Animated cutaway through the electronics and glass, centred on
      // the camera axis. Leave the cap and outer shell around the opening.
      if (port.w > 0.) {
        vec3 q = p - hull;
        if (length(q - dot(q, port.xyz) * port.xyz) < port.w) discard;
      }
      vec2 uvWave = (p.xz + p.y * vec2(.48, .42) / .77) * .124;
      float caustic = texture2D(swell, uvWave + clock * vec2(.015, .005)).b;
      float surface = (reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix)).y;
      float sky = smoothstep(-.3, .9, surface);
      outgoingLight *= mix(.67 + .68 * caustic, 1., smoothstep(-.2,.1,p.y));
      outgoingLight += vec3(.10,.28,.33) * sky * metalnessFactor * diffuseColor.rgb;
      if (diffuseColor.a < 1.) {
        float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
        diffuseColor.a += .54 * edge;
        outgoingLight += vec3(.2,.58,.63) * sky * edge;
      }
      // Light returning from a disabled vehicle falls off at depth.
      outgoingLight *= mix(vec3(1.),vec3(.16,.30,.40),smoothstep(8.,85.,-p.y));
      #include <opaque_fragment>
    `,
      )
  }
}

// Repeated fittings in the CAD export share geometry and material. Batch
// them in model space while preserving the eight independently moving hubs.
function batchFittings(model: THREE.Group, rotors: THREE.Object3D[]) {
  const groups = new Map<string, THREE.Mesh[]>()
  model.updateMatrixWorld()
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || node.material.transparent) return
    for (let parent = node.parent; parent; parent = parent.parent) if (rotors.includes(parent)) return
    const key = node.geometry.uuid + node.material.uuid
    const batch = groups.get(key)
    if (batch) batch.push(node)
    else groups.set(key, [node])
  })
  const inverse = model.matrixWorld.clone().invert()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const mesh = new THREE.InstancedMesh(group[0].geometry, group[0].material, group.length)
    group.forEach((part, i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(inverse, part.matrixWorld))
      part.visible = false
    })
    model.add(mesh)
  }
}

// A separate, lazy preview keeps model rotations out of a recording. Share
// geometry with the dive, but give the print preview dry, studio-lit surfaces.
function modelPreview(model: THREE.Group, profile: Profile) {
  const studio = new THREE.Scene()
  const sample = model.clone()
  sample.position.setScalar(0)
  sample.quaternion.identity()
  sample.visible = true
  const clones = new Map<THREE.Material, THREE.Material>()
  sample.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const copy = (m: THREE.Material) => {
      if (!clones.has(m)) {
        const clone = m.clone()
        clones.set(m, clone)
      }
      return clones.get(m)!
    }
    child.material = Array.isArray(child.material) ? child.material.map(copy) : copy(child.material)
  })
  applyPrintMaterials(sample)
  const bounds = new THREE.Box3().setFromObject(sample).getBoundingSphere(new THREE.Sphere())
  const pose = new THREE.Group()
  sample.position.sub(bounds.center)
  pose.add(sample)
  const light = new THREE.DirectionalLight(0xfff8ee, 2.25)
  light.position.set(1, 2, -1)
  const camera = new THREE.PerspectiveCamera(37, 1, 0.01, 3)
  camera.position.set(0.38, 0.26, -0.44)
  camera.lookAt(0, 0, 0)
  studio.add(pose, light, new THREE.HemisphereLight(0xffffff, 0xa0acbd, 1.85))
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  let last = performance.now()
  let previous: HTMLCanvasElement | undefined
  let dirty = true
  const previewRotation = new THREE.Quaternion()
  const rotors = rotorNames.map((name) => sample.getObjectByName('thruster_' + name + '_rotor')!)
  return (canvas: HTMLCanvasElement, change: boolean, sim?: Simulation) => {
    if (change) applyModelAppearance(sample, profile.modelAppearance)
    const now = performance.now()
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (sim || canvas.classList.contains('model-sample')) {
      // The app faces the stern and shows yaw error only under stabilization.
      camera.fov = 50
      camera.position.set(0, 0, (bounds.radius * 3.5) / 1.45)
      camera.lookAt(0, 0, 0)
      if (sim) {
        const yaw = sim.stabilized ? ((sim.desiredHeading - sim.heading + 540) % 360) - 180 : 0
        pose.rotation.set((sim.pitch * Math.PI) / 180, (yaw * Math.PI) / 180, (-sim.roll * Math.PI) / 180)
        rotors.forEach((rotor, i) => {
          const pin = profile.thrusterPinSetup.identifiers.indexOf(i)
          rotor.rotateY(Math.abs(sim.thrusters[pin] ?? 0) * 10 * Math.PI * dt)
        })
        dirty = true
      } else pose.quaternion.identity()
    } else {
      camera.fov = 37
      camera.position.set(0.38, 0.26, -0.44)
      camera.lookAt(0, 0, 0)
      pose.quaternion.copy(previewRotation)
      if (canvas.dataset.pin !== undefined) {
        rotors[Number(canvas.dataset.pin)].rotateY(Math.PI * dt * Number(canvas.dataset.spin))
        dirty = true
      }
    }
    if (canvas !== previous) {
      previous = canvas
      canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
      canvas.onpointermove = (e) => {
        if (!canvas.hasPointerCapture(e.pointerId)) return
        pose.rotateOnWorldAxis(
          camera.localToWorld(new THREE.Vector3(0, 1, 0)).sub(camera.position),
          e.movementX * 0.012,
        )
        pose.rotateOnWorldAxis(
          camera.localToWorld(new THREE.Vector3(1, 0, 0)).sub(camera.position),
          e.movementY * 0.012,
        )
        previewRotation.copy(pose.quaternion)
        dirty = true
      }
      dirty = true
    }
    const w = sim ? 112 : canvas.clientWidth,
      h = sim ? 112 : canvas.clientHeight
    if (!w || !h || (!change && !dirty && canvas.width === w * 2 && canvas.height === h * 2)) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      canvas.width = w * 2
      canvas.height = h * 2
    }
    if (renderer.domElement.width !== w * 2 || renderer.domElement.height !== h * 2)
      renderer.setSize(w * 2, h * 2, false)
    renderer.render(studio, camera)
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(renderer.domElement, 0, 0)
    dirty = false
  }
}

export async function loadVehicle(scene: THREE.Scene, water: WaterUniforms, profile: Profile) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: model } = await loader.loadAsync('/manafish.glb')
  // The app's GLB already uses metres, +Y up and -Z forward.
  applyPrintMaterials(model)
  const port = new THREE.Vector4(0, 0, 1, 0)
  const axis = new THREE.Vector3()
  const materials = new Set<THREE.MeshStandardMaterial>()
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    for (const material of [child.material].flat()) {
      if (material instanceof THREE.MeshStandardMaterial && !materials.has(material)) {
        underwater(material, water, port)
        materials.add(material)
      }
      if (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) {
        material.transmission = 0
        material.opacity = 0.2
        material.transparent = true
        material.depthWrite = false
        material.roughness = 0.05
      }
    }
  })
  const rotors = rotorNames.map((name) => model.getObjectByName('thruster_' + name + '_rotor')!)
  batchFittings(model, rotors)
  addFitting(model)
  scene.add(model)
  let preview: ReturnType<typeof modelPreview> | undefined
  let finish = ''
  let previewFinish = ''
  let lastDraw = 0
  function customize(sim?: Simulation) {
    const canvases = document.querySelectorAll<HTMLCanvasElement>(
      sim
        ? '[data-overlay-grid] .overlay-cell:not([hidden]) [data-style=attitudeModel3D] canvas'
        : '#options[open] #model-preview, #options[open] [data-style=attitudeModel3D] .model-sample',
    )
    const canvas = canvases[0]
    if (canvas && !preview) {
      preview = modelPreview(model, profile)
    }
    const key = JSON.stringify(profile.modelAppearance)
    const changed = key !== finish
    if (changed) applyModelAppearance(model, profile.modelAppearance)
    finish = key
    if (canvas && canvas.clientWidth) {
      preview?.(canvas, key !== previewFinish, sim)
      previewFinish = key
      for (let i = 1; i < canvases.length; i++) {
        const copy = canvases[i]
        copy.width = canvas.width
        copy.height = canvas.height
        copy.getContext('2d')!.drawImage(canvas, 0, 0)
      }
    }
    return changed
  }
  customize()
  function instruments(sim: Simulation, now: number) {
    model.visible = false
    if (
      now - lastDraw > 66 &&
      profile.overlay.layouts
        .find((l) => l.id === profile.overlay.activeLayoutId)
        ?.widgets.some((w) => w.type === 'attitudeModel3D')
    ) {
      lastDraw = now
      customize(sim)
    }
  }
  function launch(
    sim: Pick<Simulation, 'position' | 'orientation' | 'thrusters'>,
    dt: number,
    onboard: boolean,
    aperture = 0,
  ) {
    model.visible = !onboard
    if (onboard) return
    axis.set(0, 0, 1).applyQuaternion(sim.orientation)
    port.set(axis.x, axis.y, axis.z, aperture)
    model.position.copy(sim.position)
    model.quaternion.copy(sim.orientation)
    for (let i = 0; i < rotors.length; i++) {
      // Limit inter-frame rotation so the blades do not appear to reverse at low FPS.
      const radians = sim.thrusters[i] * (6000 / 60) * Math.PI * 2 * dt
      rotors[i].rotateY(THREE.MathUtils.clamp(radians, -0.92, 0.92))
    }
  }
  return { launch, instruments, customize }
}
