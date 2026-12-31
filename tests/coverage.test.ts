import { expect, test } from 'vitest'
import { PAINT_COMPLETE_RATIO, PaintCoverage } from '../src/coverage'
import { beginOp, beginStamp } from '../src/paint'
import { pictures, type Picture } from '../src/pictures'

const boxPicture: Picture = {
  id: 'box',
  name: '네모',
  image: '',
  strokes: [],
  regions: [
    {
      id: 'r0',
      rings: [
        [
          [200, 200],
          [800, 200],
          [800, 800],
          [200, 800],
        ],
      ],
    },
  ],
}

test('그림 바깥만 칠하면 비율은 0이고 미완성이다', () => {
  const cov = new PaintCoverage(boxPicture)
  expect(cov.total).toBeGreaterThan(0)
  cov.applySegment([0, 50], [1000, 50], 40, false)
  cov.applySegment([50, 0], [50, 1000], 40, false)
  expect(cov.filled).toBe(0)
  expect(cov.ratio).toBe(0)
  expect(cov.done).toBe(false)
})

test('안쪽의 89%까지는 미완성이고, 90% 이상 채우면 완성된다', () => {
  expect(PAINT_COMPLETE_RATIO).toBe(0.9)
  const cov = new PaintCoverage(boxPicture)
  // y: 220..700 구간을 채워 약 86% 덮음
  for (let y = 220; y <= 700; y += 30) {
    cov.applySegment([200, y], [800, y], 25, false)
  }
  expect(cov.ratio).toBeGreaterThan(0.8)
  expect(cov.ratio).toBeLessThan(0.9)
  expect(cov.done).toBe(false)

  // y: 725 까지 더 칠해 90% 이상 95% 미만 구간에서 완성되는지 확인
  cov.applySegment([200, 725], [800, 725], 20, false)
  expect(cov.ratio).toBeGreaterThanOrEqual(0.9)
  expect(cov.ratio).toBeLessThan(0.95)
  expect(cov.done).toBe(true)
})

test('지우개로 지우면 채운 비율이 줄어들고, 다시 90% 넘겨야 완성된다', () => {
  const cov = new PaintCoverage(boxPicture)
  for (let y = 220; y <= 780; y += 40) {
    cov.applySegment([200, y], [800, y], 35, false)
  }
  expect(cov.done).toBe(true)
  const fullFilled = cov.filled

  // 가운데를 크게 지움
  cov.applySegment([200, 500], [800, 500], 120, true)
  expect(cov.filled).toBeLessThan(fullFilled)
  expect(cov.done).toBe(false)

  // 지운 곳을 다시 칠하면 완성
  cov.applySegment([200, 500], [800, 500], 130, false)
  expect(cov.done).toBe(true)
})

test('도장과 PaintOp 적용도 색칠 커버리지에 반영된다', () => {
  const cov = new PaintCoverage(boxPicture)
  cov.applyOp(beginStamp('star', [500, 500], 'large'))
  expect(cov.filled).toBeGreaterThan(0)
  const afterStamp = cov.filled

  const op = beginOp({ kind: 'color', color: '#E53935' }, [250, 250], null, 'large')!
  op.points.push([750, 250])
  cov.applyOp(op)
  expect(cov.filled).toBeGreaterThan(afterStamp)
})

test('빈 종이나 칸이 없는 그림은 NaN 없이 절대 완성되지 않는다', () => {
  const blank = new PaintCoverage(null)
  expect(blank.total).toBe(0)
  expect(blank.ratio).toBe(0)
  expect(blank.done).toBe(false)
  expect(blank.applySegment([0, 0], [1000, 1000], 500, false)).toBe(false)

  const empty = new PaintCoverage({ id: 'e', name: '빈', image: '', strokes: [], regions: [] })
  expect(empty.total).toBe(0)
  expect(empty.ratio).toBe(0)
  expect(empty.done).toBe(false)
})

test('reset 후에는 채운 칸이 0으로 초기화된다', () => {
  const cov = new PaintCoverage(pictures[0])
  expect(cov.total).toBeGreaterThan(100)
  cov.applySegment([0, 500], [1000, 500], 600, false)
  expect(cov.done).toBe(true)
  cov.reset()
  expect(cov.filled).toBe(0)
  expect(cov.ratio).toBe(0)
  expect(cov.done).toBe(false)
})
