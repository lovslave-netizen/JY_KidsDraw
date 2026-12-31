import { expect, test } from 'vitest'
import type { Point } from '../src/geometry'
import { advanceTrace, coveredRuns, startTrace, traceProgress, traceTolerance } from '../src/trace'

// 둘레 400 (100x100 정사각형), 점 40개 (간격 10)
const square: Point[] = [
  ...Array.from({ length: 10 }, (_, i) => [i * 10, 0] as const),
  ...Array.from({ length: 10 }, (_, i) => [100, i * 10] as const),
  ...Array.from({ length: 10 }, (_, i) => [100 - i * 10, 100] as const),
  ...Array.from({ length: 10 }, (_, i) => [0, 100 - i * 10] as const),
]

test('순서 없이 윤곽선의 아무 위치(중간)에서 시작해도 그 근처만 채워진다', () => {
  const s = advanceTrace(startTrace(square.length), square, [100, 30], [100, 70], 15)
  expect(s.done).toBe(false)
  expect(s.covered[15]).toBe(true) // [100, 50] 채워짐
  expect(s.covered[0]).toBe(false) // [0, 0] 안 채워짐
  expect(s.covered[35]).toBe(false) // [0, 50] 안 채워짐
})

test('윤곽선에서 멀리 대충 그으면 아무 곳도 채워지지 않는다', () => {
  const s0 = startTrace(square.length)
  expect(advanceTrace(s0, square, [50, 50], [50, 50], 15)).toBe(s0)
  expect(advanceTrace(s0, square, [200, 0], [200, 100], 34)).toBe(s0)
})

test('전체의 95% 이상 채워지면 완성되고, 94%까지는 미완성이다', () => {
  const line: Point[] = Array.from({ length: 100 }, (_, i) => [i * 10, 0] as const)
  const almost = advanceTrace(startTrace(line.length), line, [0, 0], [920, 0], 15)
  expect(traceProgress(almost)).toBeGreaterThanOrEqual(0.9)
  expect(traceProgress(almost)).toBeLessThan(0.95)
  expect(almost.done).toBe(false)

  const done = advanceTrace(almost, line, [920, 0], [950, 0], 15)
  expect(done.done).toBe(true)
  expect(done.covered.every(Boolean)).toBe(true)
})

test('손을 뗐다가 다른 쪽부터 이어 그려도 누적되어 완성된다', () => {
  let s = startTrace(square.length)
  s = advanceTrace(s, square, [100, 0], [100, 100], 15)
  s = advanceTrace(s, square, [0, 100], [0, 0], 15)
  s = advanceTrace(s, square, [0, 0], [100, 0], 15)
  expect(s.done).toBe(false)
  s = advanceTrace(s, square, [100, 100], [20, 100], 15)
  expect(s.done).toBe(true)
})

test('다 끝난 뒤에는 더 바뀌지 않는다', () => {
  const line: Point[] = Array.from({ length: 20 }, (_, i) => [i * 10, 0] as const)
  const done = advanceTrace(startTrace(line.length), line, [0, 0], [190, 0], 15)
  expect(done.done).toBe(true)
  expect(advanceTrace(done, line, [0, 0], [50, 0], 15)).toBe(done)
})

test('닫힌 윤곽선의 끝과 시작 경계를 가로지르는 구간이 끊기지 않고 하나의 선으로 묶인다', () => {
  const covered = [true, true, false, false, true, true]
  const runs = coveredRuns(covered, true)
  expect(runs).toEqual([[4, 5, 0, 1]])
})

test('화면 크기에 따른 허용 반경은 28~38 사이로 제한된다', () => {
  expect(traceTolerance(360, 344)).toBeGreaterThanOrEqual(28)
  expect(traceTolerance(360, 344)).toBeLessThanOrEqual(38)
  expect(traceTolerance(1000, 300)).toBe(38)
  expect(traceTolerance(200, 400)).toBe(28)
})
