import type { JSX } from 'solid-js'

// The editor is opened from pause, so use the same undisturbed camera frame
// throughout a drag. The WebGL drawing buffer itself is cleared after display.
export function CameraFrame(props: { children: JSX.Element; class?: string }) {
  return (
    <div
      class={`relative isolate overflow-hidden aspect-[4/3] bg-(--scene-background) ${props.class ?? ''}`}
      data-camera-frame
    >
      {props.children}
    </div>
  )
}

export function VideoStream(_props: { preview?: boolean }) {
  function drawFrame(canvas: HTMLCanvasElement) {
    const frame = document.querySelector<HTMLCanvasElement>('#pilot-still')
    if (!frame?.width) return
    canvas.width = frame.width
    canvas.height = frame.height
    canvas.getContext('2d')?.drawImage(frame, 0, 0)
  }
  return <canvas ref={drawFrame} class="absolute inset-0 size-full" aria-hidden="true" />
}

export function useVideoSession() {
  return {
    loading: () => false,
    error: () => !document.querySelector<HTMLCanvasElement>('#pilot-still')?.width,
  }
}
