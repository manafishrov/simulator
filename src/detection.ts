import { Matrix4, Vector3, type InstancedMesh, type PerspectiveCamera } from 'three'
import { blocked } from './visibility'
import type { Profile } from './profile'

// The simulator knows where each shoal is. Bound the visible fish in the
// camera feed, without exposing any objects in the surrounding survey.
export function createDetector(
  schools: InstancedMesh[],
  profile: Profile,
  masked: (eye: Vector3, target: Vector3) => boolean,
) {
  const frame = document.querySelector<HTMLElement>('[data-camera-frame]')!
  const layer = document.createElement('div')
  layer.className = 'detections'
  frame.prepend(layer)
  const boxes = schools.map(() => {
    const box = document.createElement('div')
    layer.append(box)
    box.hidden = true
    return box
  })
  const point = new Vector3(),
    instance = new Matrix4()
  return (camera: PerspectiveCamera) => {
    const { detection, camera: settings } = profile
    layer.hidden = !detection.enabled
    if (layer.hidden) return
    const flipX = settings.hflip !== (settings.rotation === 180)
    const flipY = settings.vflip !== (settings.rotation === 180)
    schools.forEach((school, i) => {
      const box = boxes[i]
      box.hidden = true
      point.copy(school.boundingSphere!.center).applyMatrix4(school.matrixWorld)
      const distance = point.distanceTo(camera.position)
      if (
        !school.visible ||
        distance > 14 ||
        masked(camera.position, point) ||
        blocked(camera.position, point)
      )
        return
      let x0 = 1,
        y0 = 1,
        x1 = 0,
        y1 = 0,
        count = 0
      for (let j = 0; j < school.count; j++) {
        school.getMatrixAt(j, instance)
        point.setFromMatrixPosition(instance).applyMatrix4(school.matrixWorld).project(camera)
        if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue
        const x = 0.5 + point.x * (flipX ? -0.5 : 0.5),
          y = 0.5 + point.y * (flipY ? 0.5 : -0.5)
        x0 = Math.min(x0, x)
        y0 = Math.min(y0, y)
        x1 = Math.max(x1, x)
        y1 = Math.max(y1, y)
        count++
      }
      const confidence = Math.sqrt(count / school.count) * (1 - 0.45 * (distance / 14) ** 2)
      if (count < 5 || confidence < detection.confidenceThreshold) return
      box.hidden = false
      box.style.cssText = `left:${100 * x0}%;top:${100 * y0}%;width:${100 * (x1 - x0)}%;height:${100 * (y1 - y0)}%`
      box.textContent =
        (detection.showLabels ? 'Fish ' : '') + (detection.showTrackIds ? '#' + (i + 1) : '')
    })
  }
}
