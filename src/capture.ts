// Capture the camera feed only, like the desktop app. A WebGL drawing buffer
// is transient, so photos must be read before the frame is presented.
function download(blob: Blob, extension: string) {
  const link = document.createElement('a')
  link.download = 'Manafish-' + new Date().toISOString().replaceAll(':', '-') + '.' + extension
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}

export function createCapture(canvas: HTMLCanvasElement, notify: (message: string) => void) {
  let pending = false
  let recorder: MediaRecorder | undefined
  let start = 0

  function toggleRecording() {
    if (recorder) {
      if (recorder.state !== 'inactive') recorder.stop()
      return
    }
    if (!window.MediaRecorder || !canvas.captureStream) {
      notify('This browser cannot record the camera feed.')
      return
    }
    const stream = canvas.captureStream(30)
    const cleanup = () => {
      stream.getTracks().forEach(track => track.stop())
      recorder = undefined
    }
    try {
      const video = new MediaRecorder(stream)
      const chunks: Blob[] = []
      video.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data) }
      video.onstop = () => {
        cleanup()
        if (chunks.length > 0) {
          download(new Blob(chunks, { type: video.mimeType }), video.mimeType.includes('mp4') ? 'mp4' : 'webm')
        } else notify('The recording contained no frames.')
      }
      video.onerror = () => notify('Camera recording interrupted.')
      video.start(1000)
      recorder = video
      start = performance.now()
    } catch {
      cleanup()
      notify('This browser could not start a recording.')
    }
  }

  return {
    toggleRecording,
    recording: () => recorder?.state === 'recording',
    elapsed: () => Math.floor((performance.now() - start) / 1000),
    photo() { pending = true },
    afterRender() {
      if (!pending) return
      pending = false
      canvas.toBlob(blob => {
        if (blob) download(blob, 'png')
        else notify('The camera frame could not be saved.')
      })
    },
  }
}
