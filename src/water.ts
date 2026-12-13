import { MathUtils, Vector3, Vector4 } from 'three'
import { floorAt } from './terrain.ts'

const { smoothstep } = MathUtils

// Water masses span tens of metres. Sample once at the port for the whole
// feed, with distance-dependent transmission applied to individual surfaces.
export class WaterColumn {
  // Linear scattered light, with the proportion replacing the open sea in w.
  readonly tint = new Vector4(0, 0, 0, 0)
  // RGB attenuation per metre, including absorption and scattering.
  readonly extinction = new Vector3()
  turbidity = 0

  sample(x: number, y: number, z: number) {
    // Long interleaving fronts rather than boundaries around individual finds.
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
    // Silt hangs over the bed. A weak surface plume extends past the lip of
    // a bank, but the entire trench below it shouldn't turn brown.
    const clearance = mud > 0 ? y - floorAt(x, z) : 0
    const silt =
      (1 - atlantic) *
      mud *
      (0.38 + 0.62 * (1 - smoothstep(clearance, 0.6, 8))) *
      (1 - smoothstep(depth, 14, 33))
    const bloom = Math.max(
      plume(-203, -67, 52, 55, 0.28),
      plume(-149, 85, 111, 107, -0.38),
      0.85 * plume(-94, 11, 66, 76, 0.18),
    )
    const green = bloom * (1 - smoothstep(depth, 6, 26)) * (1 - silt - atlantic)
    const mineral =
      Math.max(plume(77, -248, 65, 78, -0.18), plume(92, -108, 79, 88, 0.32)) *
      (1 - smoothstep(depth, 12, 42)) *
      (1 - silt - green - atlantic)

    const mix = silt + green + mineral + atlantic
    this.tint.set(
      0.153 * silt + 0.026 * green + 0.028 * mineral + 0.016 * atlantic,
      0.104 * silt + 0.143 * green + 0.204 * mineral + 0.091 * atlantic,
      0.044 * silt + 0.068 * green + 0.215 * mineral + 0.32 * atlantic,
      mix,
    )
    if (mix > 0) {
      this.tint.x /= mix
      this.tint.y /= mix
      this.tint.z /= mix
    }
    this.extinction.set(
      0.254 + 0.087 * silt + 0.057 * green + 0.016 * mineral,
      0.135 + 0.139 * silt + 0.045 * green - 0.014 * mineral - 0.009 * atlantic,
      0.115 + 0.243 * silt + 0.122 * green + 0.009 * mineral - 0.022 * atlantic,
    )
    this.turbidity = silt + 0.45 * green + 0.12 * mineral
    return this
  }
}
