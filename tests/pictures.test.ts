import { expect, test } from 'vitest'
import { distance, type Point } from '../src/geometry'
import { pictures, regionAt, strokePaths } from '../src/pictures'

const lengthOf = (path: Point[]) => path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0)
const byId = (id: string) => pictures.find((p) => p.id === id)!

test('스케치 21개가 모두 있고 id 가 겹치지 않는다', () => {
  expect(pictures.map((p) => p.name)).toEqual([
    '강아지', '고양이', '코끼리', '사자', '물고기', '고래', '꽃게', '상어', '거북이', '새', '병아리', '오리', '나비', '꿀벌', '무당벌레',
    '자동차', '기차', '비행기', '공룡', '사과', '딸기',
  ])
  expect(new Set(pictures.map((p) => p.id)).size).toBe(21)
})

test.each(pictures)('$name: 선 그림과 맨 바깥 윤곽선 1개, 칸이 있다', (p) => {
  expect(p.image).toContain(p.id)
  expect(p.strokes.length).toBe(1)
  expect(p.strokes[0].closed).toBe(true)
  expect(p.strokes[0].points.length).toBeGreaterThanOrEqual(80)
  expect(p.regions.length).toBeGreaterThanOrEqual(3)
  for (const path of strokePaths(p)) expect(lengthOf(path)).toBeGreaterThanOrEqual(1500)
  for (const r of p.regions) expect(r.rings.length).toBeGreaterThanOrEqual(1)
})

test.each(pictures)('$name: 종이 밖으로 나가지 않는다', (p) => {
  for (const n of [...strokePaths(p).flat(), ...p.regions.flatMap((r) => r.rings.flat())].flat()) {
    expect(n).toBeGreaterThanOrEqual(20)
    expect(n).toBeLessThanOrEqual(980)
  }
})

test('선으로 나뉜 곳은 다른 칸이고 바깥은 칸이 아니다', () => {
  const lion = byId('lion')
  const face = regionAt(lion, [500, 330])
  const mane = regionAt(lion, [500, 110])
  expect(face).not.toBeNull()
  expect(mane).not.toBeNull()
  expect(face).not.toBe(mane)
  expect(regionAt(lion, [5, 5])).toBeNull()
})

test('다른 칸을 둘러싼 칸은 안쪽 구멍을 자기 칸으로 치지 않는다', () => {
  const dog = byId('dog')
  const muzzle = regionAt(dog, [480, 520])
  const head = regionAt(dog, [480, 200])
  expect(muzzle).not.toBeNull()
  expect(head).not.toBe(muzzle)
  expect(head!.rings.length).toBeGreaterThan(1)
})
