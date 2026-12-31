export type AndroidSaveBridge = {
  savePng(base64Png: string, filename: string): boolean
}

export type SaveDeps = {
  androidSave?: AndroidSaveBridge | null
  canShare?: (data: ShareData) => boolean
  share?: (data: ShareData) => Promise<void>
  triggerDownload?: (dataUrl: string, filename: string) => void
}

declare global {
  interface Window {
    AndroidSave?: AndroidSaveBridge
  }
}

/** 흰 종이 + 정리된 색칠 레이어 + 진한 선 그림을 합쳐 최종 PNG 캔버스를 만든다. */
export function renderFinalCanvas(
  layer: HTMLCanvasElement,
  sketch: HTMLImageElement | null,
  size = 1600,
): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = out.height = size
  const ctx = out.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(layer, 0, 0, size, size)
  if (sketch && sketch.naturalWidth) {
    ctx.drawImage(sketch, 0, 0, size, size)
  }
  return out
}

function defaultTriggerDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    } catch {
      resolve(null)
    }
  })
}

/** 플랫폼에 맞게 완성된 그림을 PNG 로 저장한다. */
export async function saveDrawingPng(
  canvas: HTMLCanvasElement,
  filename: string,
  deps?: SaveDeps,
): Promise<boolean> {
  const androidSave = deps !== undefined ? deps.androidSave : typeof window !== 'undefined' ? window.AndroidSave : null
  if (androidSave) {
    try {
      const dataUrl = canvas.toDataURL('image/png')
      const base64 = dataUrl.replace(/^data:image\/png;base64,/, '')
      return Boolean(androidSave.savePng(base64, filename))
    } catch {
      return false
    }
  }

  const canShare =
    deps !== undefined
      ? deps.canShare
      : typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
        ? (d: ShareData) => navigator.canShare(d)
        : undefined
  const share =
    deps !== undefined
      ? deps.share
      : typeof navigator !== 'undefined' && typeof navigator.share === 'function'
        ? (d: ShareData) => navigator.share(d)
        : undefined

  if (canShare && share && typeof File !== 'undefined') {
    const blob = await canvasToBlob(canvas)
    if (blob) {
      const file = new File([blob], filename, { type: 'image/png' })
      const shareData: ShareData = { files: [file] }
      if (canShare(shareData)) {
        try {
          await share(shareData)
          return true
        } catch (err) {
          if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
            return false
          }
          // 공유 시트 오류가 나면 아래 다운로드 폴백으로 이어간다
        }
      }
    }
  }

  try {
    const triggerDownload = deps?.triggerDownload ?? defaultTriggerDownload
    const dataUrl = canvas.toDataURL('image/png')
    triggerDownload(dataUrl, filename)
    return true
  } catch {
    return false
  }
}
