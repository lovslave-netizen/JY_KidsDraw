import type { Point } from './geometry'

export const COMPLETE_RATIO = 0.95

/** covered: 윤곽선 각 점이 채워졌는지, count: 채워진 점 수, done: 95% 이상 완성 여부. */
export type TraceState = { covered: boolean[]; count: number; done: boolean }

export const startTrace = (pointCount = 0): TraceState => ({
  covered: Array<boolean>(pointCount).fill(false),
  count: 0,
  done: false,
})

/** 화면 짧은 변에 비례하되 종이 좌표 28~38 사이로 허용 반경을 제한한다. */
export function traceTolerance(viewportMin: number, paperSize: number): number {
  const raw = (viewportMin * 0.035 * 1000) / Math.max(1, paperSize)
  return Math.min(38, Math.max(28, raw))
}

export function traceProgress(state: TraceState): number {
  return state.covered.length ? state.count / state.covered.length : 1
}

/** 손가락이 from→to 로 지나간 선분 근처(tolerance 이내)의 윤곽선 점들을 순서 없이 채운다. */
export function advanceTrace(
  state: TraceState,
  outline: Point[],
  from: Point,
  to: Point,
  tolerance: number,
): TraceState {
  if (state.done || !outline.length) return state
  const tolSq = tolerance * tolerance
  let nextCovered: boolean[] | null = null
  let count = state.count

  for (let i = 0; i < outline.length; i++) {
    if (state.covered[i]) continue
    if (distSqToSegment(outline[i], from, to) <= tolSq) {
      if (!nextCovered) nextCovered = state.covered.slice()
      nextCovered[i] = true
      count++
    }
  }

  if (!nextCovered) return state
  if (count / outline.length >= COMPLETE_RATIO) {
    return { covered: Array<boolean>(outline.length).fill(true), count: outline.length, done: true }
  }
  return { covered: nextCovered, count, done: false }
}

/** 채워진 윤곽선 점들을 끊기지 않는 연속 인덱스 구간 목록으로 묶는다. */
export function coveredRuns(covered: boolean[], closed: boolean): number[][] {
  const n = covered.length
  if (!n) return []
  const runs: number[][] = []
  let cur: number[] = []
  for (let i = 0; i < n; i++) {
    if (covered[i]) {
      cur.push(i)
    } else if (cur.length) {
      runs.push(cur)
      cur = []
    }
  }
  if (cur.length) runs.push(cur)
  if (closed && runs.length === 1 && runs[0].length === n) {
    runs[0].push(0)
  } else if (closed && runs.length > 1 && covered[0] && covered[n - 1]) {
    const last = runs.pop()!
    runs[0] = [...last, ...runs[0]]
  }
  return runs
}

function distSqToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const lenSq = dx * dx + dy * dy
  let t = 0
  if (lenSq > 0) {
    t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq
    if (t < 0) t = 0
    else if (t > 1) t = 1
  }
  const px = a[0] + t * dx - p[0]
  const py = a[1] + t * dy - p[1]
  return px * px + py * py
}
