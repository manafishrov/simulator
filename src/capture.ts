import { t } from './i18n'
import { recordingFormat } from './video'
import type { Profile } from './profile'

// Capture the camera feed only, like the desktop app. A WebGL drawing buffer
// is transient, so photos must be read before the frame is presented.
function download(blob: Blob, extension: string) {
  const link = document.createElement('a')
  link.download = 'Manafish-' + new Date().toISOString().replaceAll(':', '-') + '.' + extension
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}

export function createCapture(
  canvas: HTMLCanvasElement,
  notify: (message: string) => void,
  profile: Profile,
) {
  let pending = false
  let recorder: MediaRecorder | undefined
  let frames: CanvasRenderingContext2D | undefined
  function frameBuffer() {
    const image = document.createElement('canvas')
    image.width = profile.camera.width
    image.height = profile.camera.height
    return image.getContext('2d', { alpha: false })!
  }
  let start = 0
  let pausedAt = 0

  function toggleRecording() {
    if (recorder) {
      if (recorder.state !== 'inactive') recorder.stop()
      return
    }
    if (!window.MediaRecorder || !canvas.captureStream) {
      notify(t('This browser cannot record the camera feed.'))
      return
    }
    const { framerate, bitrate, keyframeInterval } = profile.camera
    // MP4 requires a stable frame size across resizes and preset changes.
    // Keep this recording at the preset selected when it started.
    frames = frameBuffer()
    const stream = frames.canvas.captureStream(framerate)
    const cleanup = () => {
      stream.getTracks().forEach((track) => track.stop())
      frames = undefined
      recorder = undefined
    }
    try {
      const options = { videoBitsPerSecond: bitrate, videoKeyFrameIntervalCount: keyframeInterval }
      const mimeType = recordingFormat(profile.camera)
      const video = new MediaRecorder(
        stream,
        MediaRecorder.isTypeSupported(mimeType) ? { ...options, mimeType } : options,
      )
      const chunks: Blob[] = []
      video.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      video.onstop = () => {
        cleanup()
        if (chunks.length > 0) {
          download(
            new Blob(chunks, { type: video.mimeType }),
            video.mimeType.includes('mp4') ? 'mp4' : 'webm',
          )
        } else notify(t('The recording contained no frames.'))
      }
      video.onerror = () => notify(t('Camera recording interrupted.'))
      video.start(1000)
      recorder = video
      pausedAt = 0
      start = performance.now()
    } catch {
      cleanup()
      notify(t('This browser could not start a recording.'))
    }
  }

  return {
    toggleRecording,
    recording: () => !!recorder && recorder.state !== 'inactive',
    pause(paused: boolean) {
      if (paused && recorder?.state === 'recording') {
        pausedAt = performance.now()
        recorder.pause()
      } else if (!paused && recorder?.state === 'paused') {
        start += performance.now() - pausedAt
        pausedAt = 0
        recorder.resume()
      }
    },
    elapsed: () => Math.floor(((pausedAt || performance.now()) - start) / 1000),
    photo() {
      pending = true
    },
    get photoPending() {
      return pending
    },
    afterRender() {
      if (frames && recorder?.state === 'recording') {
        frames.drawImage(canvas, 0, 0, frames.canvas.width, frames.canvas.height)
      }
      if (!pending) return false
      pending = false
      const photo = frameBuffer()
      photo.drawImage(canvas, 0, 0, photo.canvas.width, photo.canvas.height)
      photo.canvas.toBlob((blob) => {
        if (blob) download(blob, 'png')
        else notify(t('The camera frame could not be saved.'))
      })
      return true
    },
  }
}
