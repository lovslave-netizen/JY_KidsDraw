/** 그림 좌표는 항상 0~1000. */
export type Point = readonly [number, number]

const STEP = 5

export const distance = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1])

function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const at = (i: 0 | 1) =>
    0.5 *
    (2 * p1[i] +
      (p2[i] - p0[i]) * t +
      (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t +
      (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * t * t * t)
  return [at(0), at(1)]
}

/** 점들을 부드럽게 이은 뒤 약 5 간격으로 다시 나눈다. 닫힌 선은 시작점으로 끝난다. */
export function smooth(points: Point[], closed: boolean): Point[] {
  const n = points.length
  const pick = (i: number) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))])
  const segments = closed ? n : n - 1
  const dense: Point[] = [points[0]]
  for (let i = 0; i < segments; i++) {
    for (let k = 1; k <= 60; k++) {
      dense.push(k === 60 ? pick(i + 1) : catmullRom(pick(i - 1), pick(i), pick(i + 1), pick(i + 2), k / 60))
    }
  }

  const out: Point[] = [dense[0]]
  let walked = 0
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1]
    const b = dense[i]
    const length = distance(a, b)
    let used = STEP - walked
    while (used < length) {
      const t = used / length
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      used += STEP
    }
    walked = length - (used - STEP)
  }
  out.push(dense[dense.length - 1])
  return out
}

export function pointInPolygon([x, y]: Point, polygon: Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
