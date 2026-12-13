// Amplitude (m), horizontal wave vector (rad/m), phase. Deep-water
// dispersion gives short waves a different speed from the long swell.
const waves = [
  [0.064, 0.83, 0.69, 0],
  [0.032, -1.62, 1.21, 1.3],
  [0.016, 2.64, 3.57, 2.7],
  [0.007, -6.51, 4.39, 4.6],
  [0.003, 12.4, 7.25, 1.8],
].map(([amplitude, x, z, phase]) => ({
  amplitude,
  x,
  z,
  phase,
  omega: Math.sqrt(9.81 * Math.hypot(x, z)),
}))

// All render passes and the pressure model read the same sea state.
export const waveScale = { value: 1 }
export const conditions = {
  daylight: [1, 1, 0],
  calm: [0.32, 0.86, 0.32],
  sunset: [0.78, 0.44, 1],
  squall: [2.1, 0.31, -0.8],
  night: [0.7, 0.026, -0.22],
} as const

export function surfaceAt(x: number, z: number, time: number) {
  let height = 0
  for (const w of waves)
    height += w.amplitude * Math.sin(w.x * x + w.z * z + w.phase - w.omega * time)
  return height * waveScale.value
}

// The displaced mesh, its normals and the waterline at the lens all
// use the same wave phases as the buoyancy and pressure calculations.
export const waveShader = /* glsl */ `
  uniform float waveScale;
  vec3 waves(vec2 p, float t) {
    vec3 field = vec3(0.);
    ${waves
      .map(
        (w) => `{
      vec2 k = vec2(${w.x}, ${w.z});
      float a = dot(k, p) + ${w.phase.toFixed(2)} - ${w.omega} * t;
      field += ${w.amplitude} * vec3(sin(a), k * cos(a));
    }`,
      )
      .join('\n')}
    return field * waveScale;
  }
`
