import { expect, test, vi } from 'vitest'
import { Sound } from '../src/sound'

function fakeAudio(state: string) {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
  const sources: { buffer: unknown; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended: (() => void) | null }[] = []
  return {
    state,
    currentTime: 0,
    destination: {},
    sources,
    resume: vi.fn(() => Promise.resolve()),
    createOscillator: vi.fn(() => ({ type: '', frequency: param(), connect: (n: unknown) => n, start() {}, stop() {} })),
    createGain: () => ({ gain: param(), connect: (n: unknown) => n }),
    decodeAudioData: vi.fn((buf: ArrayBuffer) => Promise.resolve({ length: buf.byteLength } as unknown as AudioBuffer)),
    createBufferSource: vi.fn(() => {
      const src = {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        connect: (n: unknown) => n,
        start: vi.fn(),
        stop: vi.fn(),
      }
      sources.push(src)
      return src
    }),
  }
}
const make = (audio: unknown, loader?: (url: string) => Promise<ArrayBuffer>) =>
  new Sound(() => audio as AudioContext, loader)

test('소리 장치를 만들 수 없어도 멈추지 않는다', () => {
  const s = new Sound(() => { throw new Error('소리 없음') })
  expect(() => { s.unlock(); s.play('done') }).not.toThrow()
})

test('다른 앱에 다녀와 멈춘 소리를 다시 켠다', () => {
  for (const state of ['suspended', 'interrupted']) {
    const audio = fakeAudio(state)
    make(audio).unlock()
    expect(audio.resume).toHaveBeenCalledTimes(1)
  }
})

test('다시 켜기에 실패해도 오류를 흘리지 않는다', async () => {
  const audio = fakeAudio('suspended')
  audio.resume = vi.fn(() => Promise.reject(new Error('거절')))
  make(audio).unlock()
  await new Promise((r) => setTimeout(r)) // 처리하지 않은 거절이 있으면 vitest 가 실패시킨다
})

test('켜져 있으면 소리를 내고 꺼져 있으면 내지 않는다', () => {
  const audio = fakeAudio('running')
  const s = make(audio)
  s.unlock()
  s.play('tap')
  expect(audio.createOscillator).toHaveBeenCalledTimes(1)
  s.enabled = false
  s.play('done')
  expect(audio.createOscillator).toHaveBeenCalledTimes(1)
})

test('음성 클립을 재생하고 연달아 누르면 앞 음성을 멈춘다', async () => {
  const audio = fakeAudio('running')
  const loader = vi.fn(async (url: string) => new ArrayBuffer(url.length))
  const s = make(audio, loader)
  s.unlock()

  await s.playClip('./audio/color-red.mp3', { interrupt: true })
  expect(audio.sources).toHaveLength(1)
  expect(audio.sources[0].start).toHaveBeenCalledTimes(1)

  await s.playClip('./audio/color-blue.mp3', { interrupt: true })
  expect(audio.sources[0].stop).toHaveBeenCalledTimes(1)
  expect(audio.sources).toHaveLength(2)
  expect(audio.sources[1].start).toHaveBeenCalledTimes(1)
})

test('먼저 누른 음성이 늦게 로드돼도 나중 음성을 덮어쓰지 않는다', async () => {
  const audio = fakeAudio('running')
  let resolveSlow!: (buf: ArrayBuffer) => void
  const loader = vi.fn((url: string) =>
    url.includes('red') ? new Promise<ArrayBuffer>((r) => { resolveSlow = r }) : Promise.resolve(new ArrayBuffer(8)),
  )
  const s = make(audio, loader)
  s.unlock()

  const pRed = s.playClip('./audio/color-red.mp3', { interrupt: true })
  const pBlue = s.playClip('./audio/color-blue.mp3', { interrupt: true })
  await pBlue
  expect(audio.sources).toHaveLength(1)

  resolveSlow(new ArrayBuffer(4))
  await pRed
  expect(audio.sources).toHaveLength(1)
})

test('소리가 꺼져 있거나 로드가 실패해도 안전하게 무시한다', async () => {
  const audio = fakeAudio('running')
  const loader = vi.fn(() => Promise.reject(new Error('offline')))
  const s = make(audio, loader)
  s.unlock()

  await expect(s.playClip('./audio/yay.mp3')).resolves.toBeUndefined()
  expect(audio.sources).toHaveLength(0)

  s.enabled = false
  await s.playClip('./audio/color-red.mp3', { interrupt: true })
  expect(loader).toHaveBeenCalledTimes(1)
})

test('stopClip 은 재생 중이거나 로드 중인 환호음(interrupt: false)도 모두 멈춘다', async () => {
  const audio = fakeAudio('running')
  let resolvePending!: (buf: ArrayBuffer) => void
  const loader = vi.fn((url: string) =>
    url.includes('pending')
      ? new Promise<ArrayBuffer>((r) => { resolvePending = r })
      : Promise.resolve(new ArrayBuffer(12)),
  )
  const s = make(audio, loader)
  s.unlock()

  await s.playClip('./audio/yay.mp3', { interrupt: false })
  expect(audio.sources).toHaveLength(1)
  const pPending = s.playClip('./audio/pending.mp3', { interrupt: false })

  s.stopClip()
  expect(audio.sources[0].stop).toHaveBeenCalledTimes(1)

  resolvePending(new ArrayBuffer(12))
  await pPending
  expect(audio.sources).toHaveLength(1)
})
