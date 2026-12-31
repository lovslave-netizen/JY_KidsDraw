import { pointInPolygon, smooth, type Point } from '../geometry'
import type { Picture, Region, Stroke } from './types'

type Part = [id: string, outline: Point[]]

export function ellipse(cx: number, cy: number, rx: number, ry: number, tilt = 0): Point[] {
  const a = (tilt * Math.PI) / 180
  return Array.from({ length: 12 }, (_, i): Point => {
    const t = (i / 12) * Math.PI * 2 - Math.PI / 2
    const x = Math.cos(t) * rx
    const y = Math.sin(t) * ry
    return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]
  })
}

export const mirror = (points: Point[]): Point[] => points.map(([x, y]): Point => [1000 - x, y])
export const dot = (cx: number, cy: number, r = 20, ry = r): Stroke => ({ points: ellipse(cx, cy, r, ry), closed: true })
export const line = (...points: Point[]): Stroke => ({ points, closed: false })

/** 코 아래의 둥근 ω 모양 입. */
export const mouth = (cx: number, cy: number): Stroke =>
  line([cx - 50, cy], [cx - 42, cy + 20], [cx - 22, cy + 26], [cx - 5, cy + 14], [cx, cy - 4], [cx + 5, cy + 14], [cx + 22, cy + 26], [cx + 42, cy + 20], [cx + 50, cy])

/** parts 는 뒤에서 앞 순서, order 는 아이가 따라 그릴 순서. */
export function build(id: string, name: string, parts: Part[], order: string[], details: Stroke[]): Picture {
  const regions: Region[] = parts.map(([partId, outline]) => ({ id: partId, points: smooth(outline, true) }))
  const strokes = order.map((partId) => {
    const at = regions.findIndex((r) => r.id === partId)
    return visibleStroke(parts[at][1], regions[at].points, regions.slice(at + 1))
  })
  return { id, name, strokes, regions, details }
}

/** 앞쪽 칸에 가려진 부분을 뺀 선. 여러 조각이면 가장 긴 것만 쓴다. */
function visibleStroke(outline: Point[], ring: Point[], front: Region[]): Stroke {
  const loop = ring.slice(0, -1)
  const hidden = loop.map((p) => front.some((r) => pointInPolygon(p, r.points)))
  const firstHidden = hidden.indexOf(true)
  if (firstHidden < 0) return { points: outline, closed: true }

  let best: Point[] = []
  let run: Point[] = []
  for (let k = 1; k <= loop.length; k++) {
    const i = (firstHidden + k) % loop.length
    if (!hidden[i]) run.push(loop[i])
    else {
      if (run.length > best.length) best = run
      run = []
    }
  }
  const last = best.length - 1
  return { points: best.filter((_, i) => i === last || (i % 8 === 0 && last - i >= 4)), closed: false }
}
