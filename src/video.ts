import { BITRATE_BPS_PER_MBPS, computeAutomaticBitrateMbps, getMaxFramerate, RESOLUTION_OPTIONS } from './app/features/settings/forms/camera/constants'

// IMX477 sensor modes and level-4 encoder budget used by the app.
export const profiles = { baseline: '42E0', main: '4D40', high: '6400' }
export const levels = { '4': '28', '4.1': '29', '4.2': '2A' }
export function recordingFormat(camera: ReturnType<typeof cameraDefaults>) {
  return 'video/mp4;codecs=avc1.' + profiles[camera.profile] + levels[camera.level]
}
export const widths = RESOLUTION_OPTIONS.map(({ width }) => width)
export const balances = {
  auto: [1, 1, 1],
  incandescent: [0.76, 1, 1.44],
  tungsten: [0.71, 1, 1.56],
  fluorescent: [1.04, 0.94, 1.16],
  indoor: [0.88, 1, 1.26],
  daylight: [1.06, 1, 0.95],
  cloudy: [1.16, 1, 0.88],
}
export const denoise = { auto: 0.23, off: 0, cdn_off: 0.08, cdn_fast: 0.32, cdn_hq: 0.55 }
export function maxRate(width: number, crop: boolean) {
  return getMaxFramerate(width, width * 0.75, crop)
}
export function bitrate(width: number, fps: number) {
  return computeAutomaticBitrateMbps(width, width * 0.75, fps) * BITRATE_BPS_PER_MBPS
}
export function cameraDefaults() {
  return {
    profile: 'baseline' as keyof typeof profiles,
    level: '4.2' as keyof typeof levels,
    width: 1440,
    height: 1080,
    framerate: 30,
    cropFov: false,
    bitrate: 13996800,
    keyframeInterval: 30,
    awb: 'auto' as keyof typeof balances,
    denoise: 'off' as keyof typeof denoise,
    brightness: 0,
    contrast: 1,
    saturation: 1,
    sharpness: 1,
    exposureValue: 0,
    rotation: 0,
    hflip: false,
    vflip: false,
  }
}
