import { expect, test, vi } from 'vitest'
import { Sound } from '../src/sound'

function fakeAudio(state: string) {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
  return {
    state,
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createOscillator: vi.fn(() => ({ type: '', frequency: param(), connect: (n: unknown) => n, start() {}, stop() {} })),
    createGain: () => ({ gain: param(), connect: (n: unknown) => n }),
  }
}
const make = (audio: unknown) => new Sound(() => audio as AudioContext)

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
