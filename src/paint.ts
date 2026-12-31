import { distance, type Point } from './geometry'
import { regionAt, type Picture } from './pictures'
import { drawStamp, type StampId } from './stamps'

export type StrokeTool = { kind: 'color'; color: string } | { kind: 'rainbow' } | { kind: 'eraser' }
export type Tool = StrokeTool | { kind: 'stamp'; stamp: StampId }
export type BrushSize = 'small' | 'medium' | 'large'

export type StrokeOp = { tool: StrokeTool; regionId: string | null; width: number; points: Point[] }
export type StampOp = { kind: 'stamp'; stamp: StampId; at: Point; size: number }
/** 손가락 한 번의 칠 또는 도장 한 번. */
export type PaintOp = StrokeOp | StampOp

export const BRUSH_WIDTHS: Record<BrushSize, { color: number; eraser: number }> = {
  small: { color: 22, eraser: 42 },
  medium: { color: 48, eraser: 72 },
  large: { color: 84, eraser: 110 },
}

export const STAMP_SIZES: Record<BrushSize, number> = {
  small: 76,
  medium: 112,
  large: 152,
}

export const isStampOp = (op: PaintOp): op is StampOp => 'kind' in op && op.kind === 'stamp'

/** clipTo 가 있으면 시작한 칸 안에만 칠한다. 칸 밖에서 시작하면 null. */
export function beginOp(tool: StrokeTool, at: Point, clipTo: Picture | null, size: BrushSize = 'medium'): StrokeOp | null {
  const width = tool.kind === 'eraser' ? BRUSH_WIDTHS[size].eraser : BRUSH_WIDTHS[size].color
  if (tool.kind === 'eraser' || !clipTo) return { tool, regionId: null, width, points: [at] }
  const region = regionAt(clipTo, at)
  return region && { tool, regionId: region.id, width, points: [at] }
}

export function beginStamp(stamp: StampId, at: Point, size: BrushSize = 'medium'): StampOp {
  return { kind: 'stamp', stamp, at, size: STAMP_SIZES[size] }
}

function rainbowAt(dist: number): string {
  return `hsl(${Math.round(dist * 0.45) % 360}, 88%, 54%)`
}

/** ctx 는 그림 좌표(0~1000)로 맞춰져 있어야 한다. fromIndex 부터의 새 점만 이어 그릴 수 있다. */
export function drawOp(ctx: CanvasRenderingContext2D, op: PaintOp, picture: Picture | null, fromIndex = 0): void {
  if (isStampOp(op)) {
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    drawStamp(ctx, op.stamp, op.at, op.size)
    ctx.restore()
    return
  }

  ctx.save()
  if (op.regionId && picture) clipToRegion(ctx, picture, op.regionId)

  const erasing = op.tool.kind === 'eraser'
  ctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over'
  ctx.lineWidth = op.width
  ctx.lineCap = ctx.lineJoin = 'round'

  if (op.tool.kind === 'rainbow') {
    const pts = op.points
    if (pts.length === 1) {
      ctx.fillStyle = rainbowAt(0)
      ctx.beginPath()
      ctx.arc(pts[0][0], pts[0][1], ctx.lineWidth / 2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      let dist = 0
      const start = Math.max(0, fromIndex)
      for (let i = 1; i <= start && i < pts.length; i++) dist += distance(pts[i - 1], pts[i])
      for (let i = Math.max(1, start + 1); i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        const seg = distance(a, b)
        const steps = Math.max(1, Math.ceil(seg / 18))
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps
          const t1 = (s + 1) / steps
          ctx.strokeStyle = rainbowAt(dist + seg * t0)
          ctx.beginPath()
          ctx.moveTo(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0)
          ctx.lineTo(a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
          ctx.stroke()
        }
        dist += seg
      }
    }
    ctx.restore()
    return
  }

  ctx.strokeStyle = ctx.fillStyle = op.tool.kind === 'color' ? op.tool.color : '#000'
  const points = op.points.slice(fromIndex)
  ctx.beginPath()
  if (points.length === 1) {
    ctx.arc(points[0][0], points[0][1], ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    addPath(ctx, points)
    ctx.stroke()
  }
  ctx.restore()
}

function clipToRegion(ctx: CanvasRenderingContext2D, picture: Picture, regionId: string): void {
  ctx.beginPath()
  for (const ring of picture.regions.find((r) => r.id === regionId)?.rings ?? []) addPath(ctx, ring)
  ctx.clip('evenodd')
}

export function addPath(ctx: CanvasRenderingContext2D, points: Point[]): void {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
}

/** 그림 안쪽(regions)의 칠만 남기고 바깥으로 삐져나온 칠을 한 번에 지운다. */
export function trimOutsidePaint(ctx: CanvasRenderingContext2D, picture: Picture): void {
  if (!picture.regions.length) return
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = '#000'
  ctx.beginPath()
  for (const region of picture.regions) {
    for (const ring of region.rings) {
      addPath(ctx, ring)
      ctx.closePath()
    }
  }
  ctx.fill('evenodd')
  ctx.restore()
}
