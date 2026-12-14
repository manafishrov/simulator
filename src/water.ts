import { brineAt, inLowerCave } from './lowerCave.ts'
import { MathUtils, Vector3, Vector4 } from 'three'
import { cover, floorAt, heightAt } from './terrain.ts'

const { smoothstep } = MathUtils
const brineTint = new Vector4(0.045, 0.085, 0.071, 1)

export class WaterColumn {
  readonly tint = new Vector4(0, 0, 0, 0)
  readonly extinction = new Vector3()
  turbidity = 0
  cave = 0
  daylight = 1
  rays = 1

  masks(eye: Vector3, target: Vector3, lamp?: Vector4) {
    if (eye.y >= 0) return false
    const distance = eye.distanceTo(target)
    if (lamp && this.daylight < 0.015) {
      const along =
        (target.x - eye.x) * lamp.x + (target.y - eye.y) * lamp.y + (target.z - eye.z) * lamp.z
      if (lamp.w <= 0 || along < 0.74 * distance) return true
    }
    const submerged = target.y > 0 ? -eye.y / (target.y - eye.y) : 1
    const up = (target.y - eye.y) / Math.max(distance, 0.001)
    const silhouette = smoothstep(this.daylight, 0.05, 0.55) * smoothstep(up, 0.18, 0.84)
    return distance * submerged * this.extinction.y * (1 - 0.52 * silhouette) > 2.55
  }

  sample(x: number, y: number, z: number) {
    const u = x + 8 * Math.sin(z * 0.063 + x * 0.017) + 2.4 * Math.cos(z * 0.16)
    const v = z + 6 * Math.sin(x * 0.073 - z * 0.02) + 2 * Math.sin(x * 0.19)
    const plume = (a: number, b: number, width: number, length: number, shear: number) =>
      1 - smoothstep(((u - a + shear * (v - b)) / width) ** 2 + ((v - b) / length) ** 2, 0.06, 1)

    const depth = Math.max(0, -y)
    const atlantic = plume(-73, -70, 52, 44, -0.32) * (1 - smoothstep(depth, 13, 37))
    const mud = Math.max(
      plume(-93, -126, 62, 81, -0.29),
      plume(-17, 164, 61, 55, 0.53),
      0.76 * plume(-163, -33, 56, 59, 0.48),
    )
    const clearance = mud > 0 ? y - floorAt(x, z) : 0
    const silt =
      (1 - atlantic) *
      mud *
      (0.38 + 0.62 * (1 - smoothstep(clearance, 0.4, 9.1))) *
      (1 - smoothstep(depth, 14, 33))
    const bloom = Math.max(
      plume(-185, -77, 52, 55, 0.28),
      plume(-149, 85, 111, 107, -0.38),
      0.85 * plume(-94, 11, 66, 76, 0.18),
    )
    const green = bloom * (1 - smoothstep(depth, 6, 26)) * (1 - silt - atlantic)
    const mineral =
      Math.max(plume(78, -162, 65, 78, -0.18), plume(92, -108, 79, 88, 0.32)) *
      (1 - smoothstep(depth, 12, 42)) *
      (1 - silt - green - atlantic)

    const deep = smoothstep(depth, 7, 36) * (1 - silt - green - mineral - atlantic)
    const mix = silt + green + mineral + atlantic + deep
    this.tint.set(
      0.153 * silt + 0.026 * green + 0.028 * mineral + 0.016 * atlantic + 0.013 * deep,
      0.104 * silt + 0.143 * green + 0.204 * mineral + 0.091 * atlantic + 0.143 * deep,
      0.044 * silt + 0.068 * green + 0.215 * mineral + 0.32 * atlantic + 0.108 * deep,
      mix,
    )
    if (mix > 0) {
      this.tint.x /= mix
      this.tint.y /= mix
      this.tint.z /= mix
    }
    this.cave = Math.max(
      Math.max(0, heightAt(cover, x, z)) * smoothstep(depth, 1, 5),
      inLowerCave(x, y, z) ? smoothstep(depth, 37, 45) : 0,
    )
    const opticalDepth = depth * (1 + 0.32 * silt + 0.13 * green - 0.22 * atlantic)
    this.rays = 1 - smoothstep(opticalDepth, 2, 12)
    const absorption =
      0.047 * Math.max(0, opticalDepth - 5) + 0.0017 * Math.max(0, opticalDepth - 22) ** 2
    const shadow =
      0.086 * Math.max(0, opticalDepth - 5) + 0.004 * Math.max(0, opticalDepth - 14) ** 2
    this.daylight = Math.exp(-MathUtils.lerp(absorption, shadow, this.cave))
    const haze = MathUtils.lerp(
      0.255 + 0.405 * silt + 0.06 * green - 0.135 * atlantic - 0.03 * mineral + 0.025 * deep,
      0.327,
      this.cave,
    )
    this.extinction.set(
      haze + 0.17 + 0.12 * deep,
      haze + 0.025 * atlantic,
      haze + 0.14 * silt + 0.085 * green + 0.08 * deep + 0.012 * mineral,
    )
    this.turbidity = silt + 0.45 * green + 0.12 * mineral
    const brine = brineAt(x, y, z)
    if (brine) {
      this.tint.lerp(brineTint, brine)
      this.extinction.addScalar(0.57 * brine)
      this.turbidity = 0.88 * brine
    }
    return this
  }
}
