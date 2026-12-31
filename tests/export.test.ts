import { expect, test, vi } from 'vitest'
import { saveDrawingPng, type SaveDeps } from '../src/export'

function fakeCanvas(dataUrl = 'data:image/png;base64,AAAA') {
  return {
    toDataURL: vi.fn(() => dataUrl),
    toBlob: vi.fn((cb: (blob: Blob | null) => void) => cb(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }))),
  } as unknown as HTMLCanvasElement
}

test('안드로이드 브리지(AndroidSave)가 있으면 base64 PNG 를 넘겨 사진첩에 저장한다', async () => {
  const savePng = vi.fn(() => true)
  const deps: SaveDeps = { androidSave: { savePng } }
  const ok = await saveDrawingPng(fakeCanvas('data:image/png;base64,iVBORw=='), 'dog.png', deps)
  expect(ok).toBe(true)
  expect(savePng).toHaveBeenCalledWith('iVBORw==', 'dog.png')
})

test('웹앱에서 파일 공유(navigator.share)를 지원하면 공유 시트로 저장한다', async () => {
  const share = vi.fn(() => Promise.resolve())
  const deps: SaveDeps = {
    canShare: () => true,
    share,
  }
  const ok = await saveDrawingPng(fakeCanvas(), 'cat.png', deps)
  expect(ok).toBe(true)
  expect(share).toHaveBeenCalledTimes(1)
})

test('사용자가 공유 시트를 취소(AbortError)하면 오류 없이 false 를 반환한다', async () => {
  const err = new Error('cancelled')
  err.name = 'AbortError'
  const deps: SaveDeps = {
    canShare: () => true,
    share: vi.fn(() => Promise.reject(err)),
  }
  const ok = await saveDrawingPng(fakeCanvas(), 'cat.png', deps)
  expect(ok).toBe(false)
})

test('브리지와 공유가 모두 없으면 다운로드 폴백을 실행한다', async () => {
  const triggerDownload = vi.fn()
  const deps: SaveDeps = { triggerDownload }
  const ok = await saveDrawingPng(fakeCanvas('data:image/png;base64,XYZ'), 'bird.png', deps)
  expect(ok).toBe(true)
  expect(triggerDownload).toHaveBeenCalledWith('data:image/png;base64,XYZ', 'bird.png')
})
