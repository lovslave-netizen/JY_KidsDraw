import { expect, test } from 'vitest'
import { smooth, type Point } from '../src/geometry'
import { advanceTrace, startTrace } from '../src/trace'

const line: Point[] = Array.from({ length: 101 }, (_, i) => [i * 5, 0] as const)

test('점선 근처를 지나면 그만큼 진행한다', () => {
  const s = advanceTrace(startTrace(), [line], [0, 10], [100, 10], 40)
  expect(s.index).toBeGreaterThanOrEqual(20)
  expect(s.done).toBe(false)
})

test('점선에서 멀면 진행하지 않는다', () => {
  expect(advanceTrace(startTrace(), [line], [0, 300], [500, 300], 40)).toEqual(startTrace())
})

test('중간부터는 시작할 수 없다', () => {
  expect(advanceTrace(startTrace(), [line], [300, 0], [500, 0], 40)).toEqual(startTrace())
})

test('한 번에 빠르게 그어도 끊기지 않는다', () => {
  expect(advanceTrace(startTrace(), [line], [0, 0], [500, 0], 40).done).toBe(true)
})

test('손을 뗐다가 이어 그릴 수 있다', () => {
  const half = advanceTrace(startTrace(), [line], [0, 0], [250, 0], 40)
  expect(half.done).toBe(false)
  expect(advanceTrace(half, [line], [250, 0], [500, 0], 40).done).toBe(true)
})

test('닫힌 선에서 끝으로 건너뛰지 않는다', () => {
  const ring = smooth([[500, 100], [900, 500], [500, 900], [100, 500]], true)
  const s = advanceTrace(startTrace(), [ring], [500, 100], [490, 100], 80)
  expect(s.done).toBe(false)
  expect(s.index).toBeLessThan(ring.length / 4)
})

test('한 획이 끝나면 다음 획의 처음에서 멈춘다', () => {
  expect(advanceTrace(startTrace(), [line, line], [0, 0], [500, 0], 40)).toEqual({ stroke: 1, index: 0, done: false })
})

test('다 끝난 뒤에는 바뀌지 않는다', () => {
  const done = advanceTrace(startTrace(), [line], [0, 0], [500, 0], 40)
  expect(advanceTrace(done, [line], [0, 0], [500, 0], 40)).toEqual(done)
})
