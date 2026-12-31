import { distance, type Point } from './geometry'

/** stroke: 지금 그릴 획, index: 그 획에서 채워진 마지막 점. */
export type TraceState = { stroke: number; index: number; done: boolean }

export const startTrace = (): TraceState => ({ stroke: 0, index: 0, done: false })

/** 화면 짧은 변에 비례하되 종이 좌표 28~38 사이로 허용 반경을 제한한다. */
export function traceTolerance(viewportMin: number, paperSize: number): number {
  const raw = (viewportMin * 0.035 * 1000) / Math.max(1, paperSize)
  return Math.min(38, Math.max(28, raw))
}

/** 획 길이에 맞춰 점선 간격과 시작점 원 크기를 조절해 짧은 선이 가려지지 않게 한다. */
export function traceGuide(length: number): { dotRadius: number; dashGap: number } {
  return {
    dotRadius: Math.min(16, Math.max(8, length * 0.25)),
    dashGap: Math.min(24, Math.max(12, length / 3)),
  }
}

export function pathLength(path: Point[]): number {
  return remaining(path, 0)
}

/** 손가락이 from→to 로 움직였을 때의 진행. 허용 반경 안에서 손가락에 가장 가까운 앞쪽 점까지만 채운다. */
export function advanceTrace(
  state: TraceState,
  strokes: Point[][],
  from: Point,
  to: Point,
  tolerance: number,
): TraceState {
  if (state.done) return state
  const path = strokes[state.stroke]
  const steps = Math.max(1, Math.ceil(distance(from, to) / (tolerance / 4)))
  let index = state.index

  for (let s = 0; s <= steps; s++) {
    const t = s / steps
    const finger: Point = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    let ahead = 0
    let best = index
    let bestDist = Infinity
    for (let i = index; i < path.length; i++) {
      if (i > index) ahead += distance(path[i - 1], path[i])
      if (ahead > tolerance * 1.1) break
      const d = distance(path[i], finger)
      if (d <= tolerance && d <= bestDist) {
        best = i
        bestDist = d
      }
    }
    index = best
  }

  if (index === state.index) return state
  const total = remaining(path, 0)
  const finishMargin = Math.min(tolerance * 0.4, total * 0.2)
  if (remaining(path, index) > finishMargin) return { ...state, index }
  if (state.stroke + 1 < strokes.length) return { stroke: state.stroke + 1, index: 0, done: false }
  return { stroke: state.stroke, index: path.length - 1, done: true }
}

function remaining(path: Point[], index: number): number {
  let length = 0
  for (let i = index + 1; i < path.length; i++) length += distance(path[i - 1], path[i])
  return length
}
