import type { Point } from './geometry'
import { regionAt, type Picture } from './pictures'

export type Tool = { kind: 'color'; color: string } | { kind: 'eraser' }
export type BrushSize = 'small' | 'medium' | 'large'
/** 손가락 한 번의 칠. regionId 가 있으면 그 칸 안에만 묻는다. */
export type PaintOp = { tool: Tool; regionId: string | null; width: number; points: Point[] }

export const BRUSH_WIDTHS: Record<BrushSize, { color: number; eraser: number }> = {
  small: { color: 22, eraser: 42 },
  medium: { color: 48, eraser: 72 },
  large: { color: 84, eraser: 110 },
}

/** clipTo 가 있으면 시작한 칸 안에만 칠한다. 칸 밖에서 시작하면 null. */
export function beginOp(tool: Tool, at: Point, clipTo: Picture | null, size: BrushSize = 'medium'): PaintOp | null {
  const width = tool.kind === 'eraser' ? BRUSH_WIDTHS[size].eraser : BRUSH_WIDTHS[size].color
  if (tool.kind === 'eraser' || !clipTo) return { tool, regionId: null, width, points: [at] }
  const region = regionAt(clipTo, at)
  return region && { tool, regionId: region.id, width, points: [at] }
}

/** ctx 는 그림 좌표(0~1000)로 맞춰져 있어야 한다. fromIndex 부터의 새 점만 이어 그릴 수 있다. */
export function drawOp(ctx: CanvasRenderingContext2D, op: PaintOp, picture: Picture | null, fromIndex = 0): void {
  ctx.save()
  if (op.regionId && picture) clipToRegion(ctx, picture, op.regionId)

  const erasing = op.tool.kind === 'eraser'
  ctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over'
  ctx.strokeStyle = ctx.fillStyle = op.tool.kind === 'color' ? op.tool.color : '#000'
  ctx.lineWidth = op.width
  ctx.lineCap = ctx.lineJoin = 'round'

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
