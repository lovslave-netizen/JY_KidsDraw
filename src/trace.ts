import { distance, type Point } from './geometry'

/** stroke: 지금 그릴 획, index: 그 획에서 채워진 마지막 점. */
export type TraceState = { stroke: number; index: number; done: boolean }

export const startTrace = (): TraceState => ({ stroke: 0, index: 0, done: false })

/** 손가락이 from→to 로 움직였을 때의 진행. 가까운 앞쪽만 살펴서 겹친 선을 건너뛰지 않는다. */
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
    for (let i = index; i < path.length; i++) {
      if (i > index) ahead += distance(path[i - 1], path[i])
      if (ahead > tolerance * 1.5) break
      if (distance(path[i], finger) <= tolerance) best = i
    }
    index = best
  }

  if (index === state.index) return state
  if (remaining(path, index) > tolerance / 2) return { ...state, index }
  if (state.stroke + 1 < strokes.length) return { stroke: state.stroke + 1, index: 0, done: false }
  return { stroke: state.stroke, index: path.length - 1, done: true }
}

function remaining(path: Point[], index: number): number {
  let length = 0
  for (let i = index + 1; i < path.length; i++) length += distance(path[i - 1], path[i])
  return length
}
