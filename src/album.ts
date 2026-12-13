import type { Discovery } from './atlas.ts'

export type Sight = { id: Discovery; distance: number; offset: number }

type Photograph = { id: Discovery; rating: number; depth: number; blob: Blob }
type Preview = { rating: number; depth: number; url: string }

// A close, centred view from a slow-moving platform usually shows more
// detail than the first frame at the edge of the detection range.
export function composition({ distance, offset }: Sight, speed: number) {
  const range = Math.max(0, 1 - Math.abs(distance - 3) / 7)
  return 0.5 * Math.max(0, 1 - offset) + 0.3 * range + 0.2 * Math.max(0, 1 - speed)
}

// Reject an unlit frame in favour of the same subject in a later lamp pass.
// A sparse sample is enough to estimate contrast without processing the feed.
export function exposure(rgba: Uint8ClampedArray) {
  let low = 255,
    high = 0
  for (let i = 0; i < rgba.length; i += 4 * 1031) {
    const value = (rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) / 4
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  return Math.min(1, (high - low) / 75)
}

// Keep one thumbnail per find. Blob encoding and storage run asynchronously.
// Scores and depth live with the pictures, separate from app settings.
export function createAlbum(found: Set<Discovery>, canvas: HTMLCanvasElement, changed: () => void) {
  const previews = new Map<Discovery, Preview>()
  const last = new Map<Discovery, number>()
  const thumbnail = document.createElement('canvas')
  thumbnail.width = 480
  thumbnail.height = 360
  const ctx = thumbnail.getContext('2d', { willReadFrequently: true })!
  let db: IDBDatabase | undefined
  let persistent = true
  function display(photo: Photograph) {
    const old = previews.get(photo.id)
    if (old && old.rating >= photo.rating) return false
    if (old) URL.revokeObjectURL(old.url)
    previews.set(photo.id, {
      rating: photo.rating,
      depth: photo.depth,
      url: URL.createObjectURL(photo.blob),
    })
    return true
  }
  const failed = () => {
    persistent = false
  }
  try {
    const request = indexedDB.open('manafish.album', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('finds', { keyPath: 'id' })
    request.onerror = failed
    request.onsuccess = () => {
      db = request.result
      const read = db.transaction('finds').objectStore('finds').getAll()
      read.onsuccess = () => {
        for (const photo of read.result as Photograph[]) {
          if (
            found.has(photo?.id) &&
            photo.blob instanceof Blob &&
            Number.isFinite(photo.rating) &&
            Number.isFinite(photo.depth)
          )
            display(photo)
        }
        changed()
      }
      read.onerror = failed
    }
  } catch {
    failed()
  }

  function eligible(id: Discovery, time: number) {
    return time - (last.get(id) ?? -Infinity) >= 1.5 && (previews.get(id)?.rating ?? 0) < 0.94
  }
  function capture(time: number, depth: number, speed: number, sights: Sight[], manual: boolean) {
    let light: number | undefined
    for (const sight of sights) {
      const { id } = sight
      if (!found.has(id) || (!manual && !eligible(id, time))) continue
      last.set(id, time)
      const best = previews.get(id)
      const quality = composition(sight, speed)
      if (best && quality < best.rating + 0.05) continue
      if (light === undefined) {
        ctx.drawImage(canvas, 0, 0, thumbnail.width, thumbnail.height)
        light = exposure(ctx.getImageData(0, 0, thumbnail.width, thumbnail.height).data)
      }
      const rating = quality * (0.4 + 0.6 * light)
      if (best && rating < best.rating + 0.05) continue
      thumbnail.toBlob(
        (blob) => {
          if (!blob) return
          const photo = { id, rating, depth, blob }
          if (!display(photo)) return
          changed()
          if (!db) return
          try {
            const write = db.transaction('finds', 'readwrite')
            write.onerror = failed
            write.objectStore('finds').put(photo)
          } catch {
            failed()
          }
        },
        'image/jpeg',
        0.84,
      )
    }
  }
  return {
    previews,
    eligible,
    capture,
    begin: () => last.clear(),
    get persistent() {
      return persistent
    },
  }
}
