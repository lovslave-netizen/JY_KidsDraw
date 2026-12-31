import { expect, test } from 'vitest'
import { smooth, type Point } from '../src/geometry'
import { advanceTrace, startTrace, traceTolerance } from '../src/trace'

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

test('선에서 조금만 떨어져 대충 그으면 진행하지 않는다', () => {
  expect(advanceTrace(startTrace(), [line], [0, 45], [500, 45], 34)).toEqual(startTrace())
})

test('짧은 선도 시작점만 건드려서는 끝나지 않는다', () => {
  const short: Point[] = [[0, 0], [10, 0], [20, 0], [30, 0], [40, 0]]
  const touched = advanceTrace(startTrace(), [short], [0, 0], [10, 0], 34)
  expect(touched.done).toBe(false)
  expect(advanceTrace(touched, [short], [10, 0], [40, 0], 34).done).toBe(true)
})

test('짧은 선을 10px 비껴 끝까지 그어도 완료된다', () => {
  const short: Point[] = [[40, 0], [30, 0], [20, 0], [10, 0], [0, 0]]
  expect(advanceTrace(startTrace(), [short], [50, -10], [10, -10], 34).done).toBe(true)
  const diag = smooth([[376, 335], [366, 339], [356, 344], [346, 348]], false)
  const shifted = diag.map(([x, y]) => [x + 10, y - 10] as const)
  let s = startTrace()
  for (let i = 1; i < shifted.length; i++) s = advanceTrace(s, [diag], shifted[i - 1], shifted[i], 36)
  expect(s.done).toBe(true)
})

test('꺾인 모서리를 대충 가로질러 건너뛰지 않는다', () => {
  const corner: Point[] = [
    ...Array.from({ length: 11 }, (_, i) => [i * 10, 0] as const),
    ...Array.from({ length: 10 }, (_, i) => [100, (i + 1) * 10] as const),
  ]
  const cut = advanceTrace(startTrace(), [corner], [0, 0], [100, 100], 34)
  expect(cut.done).toBe(false)
  expect(cut.index).toBeLessThan(12)
})

test('화면 크기에 따른 허용 반경은 28~38 사이로 제한된다', () => {
  expect(traceTolerance(360, 344)).toBeGreaterThanOrEqual(28)
  expect(traceTolerance(360, 344)).toBeLessThanOrEqual(38)
  expect(traceTolerance(1000, 300)).toBe(38)
  expect(traceTolerance(200, 400)).toBe(28)
})
