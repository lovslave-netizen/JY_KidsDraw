import { expect, test } from 'vitest'
import { distance, pointInPolygon, type Point } from '../src/geometry'
import { pictures, regionAt, strokePaths } from '../src/pictures'

const lengthOf = (path: Point[]) => path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0)

test('여덟 그림이 정한 순서로 있고 id 가 겹치지 않는다', () => {
  expect(pictures.map((p) => p.name)).toEqual(['새', '강아지', '고양이', '물고기', '토끼', '나비', '거북이', '병아리'])
  expect(new Set(pictures.map((p) => p.id)).size).toBe(8)
})

test.each(pictures)('$name: 획과 칸이 아이에게 알맞다', (p) => {
  expect(p.strokes.length).toBeGreaterThanOrEqual(3)
  expect(p.strokes.length).toBeLessThanOrEqual(7)
  expect(p.regions.length).toBeGreaterThanOrEqual(3)
  expect(p.regions.length).toBeLessThanOrEqual(8)
  expect(new Set(p.regions.map((r) => r.id)).size).toBe(p.regions.length)
  for (const path of strokePaths(p)) expect(lengthOf(path)).toBeGreaterThanOrEqual(150)
})

test.each(pictures)('$name: 종이 밖으로 나가지 않는다', (p) => {
  const all = [...strokePaths(p).flat(), ...p.regions.flatMap((r) => r.points), ...p.details.flatMap((d) => d.points)]
  for (const n of all.flat()) {
    expect(n).toBeGreaterThanOrEqual(40)
    expect(n).toBeLessThanOrEqual(960)
  }
})

test('다른 부분에 가려진 선은 따라 그리지 않는다', () => {
  const dog = pictures[1]
  const head = dog.regions.find((r) => r.id === 'head')!
  const body = strokePaths(dog)[dog.strokes.findIndex((s) => !s.closed)]
  const deepInside = body.filter((pt) => pointInPolygon(pt, head.points.map(([x, y]): Point => [500 + (x - 500) * 0.95, 380 + (y - 380) * 0.95])))
  expect(deepInside).toEqual([])
})

test('칸이 겹친 곳은 위에 있는 칸을, 빈 곳은 null 을 준다', () => {
  expect(regionAt(pictures[1], [500, 480])?.id).toBe('muzzle')
  expect(regionAt(pictures[1], [500, 220])?.id).toBe('head')
  expect(regionAt(pictures[1], [5, 5])).toBeNull()
})

test.each(pictures)('$name: 보이는 테두리에는 빠짐없이 선이 있다', (p) => {
  const drawn = strokePaths(p).flat()
  p.regions.forEach((r, i) => {
    const front = p.regions.slice(i + 1)
    const missing = r.points.filter(
      (pt) => !front.some((f) => pointInPolygon(pt, f.points)) && !drawn.some((d) => distance(d, pt) < 20),
    )
    expect(missing, r.id).toEqual([])
  })
})
