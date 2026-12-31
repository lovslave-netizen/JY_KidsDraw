import { expect, test } from 'vitest'
import { pointInPolygon, smooth, type Point } from '../src/geometry'

const maxGap = (pts: Point[]) =>
  Math.max(...pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])))

test('열린 선은 첫 점과 끝 점을 그대로 지닌다', () => {
  const s = smooth([[100, 100], [300, 250], [507, 100]], false)
  expect(s[0]).toEqual([100, 100])
  expect(s[s.length - 1]).toEqual([507, 100])
})

test('닫힌 선은 시작점으로 돌아온다', () => {
  const s = smooth([[500, 100], [900, 500], [500, 900], [100, 500]], true)
  expect(s[0]).toEqual([500, 100])
  expect(s[s.length - 1]).toEqual([500, 100])
})

test('이웃한 점 사이가 6을 넘지 않는다', () => {
  expect(maxGap(smooth([[100, 100], [300, 250], [507, 100]], false))).toBeLessThanOrEqual(6)
  expect(maxGap(smooth([[500, 100], [900, 500], [500, 900], [100, 500]], true))).toBeLessThanOrEqual(6)
})

test('사각형 안과 밖을 가른다', () => {
  const box: Point[] = [[100, 100], [200, 100], [200, 200], [100, 200]]
  expect(pointInPolygon([150, 150], box)).toBe(true)
  expect(pointInPolygon([250, 150], box)).toBe(false)
})
