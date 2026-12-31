import type { Point } from './geometry'
import { regionAt, type Picture } from './pictures'

export type Tool = { kind: 'color'; color: string } | { kind: 'eraser' }
/** 손가락 한 번의 칠. regionId 가 있으면 그 칸 안에만 묻는다. */
export type PaintOp = { tool: Tool; regionId: string | null; points: Point[] }

const COLOR_WIDTH = 60
const ERASER_WIDTH = 90

/** clipTo 가 있으면 시작한 칸 안에만 칠한다. 칸 밖에서 시작하면 null. */
export function beginOp(tool: Tool, at: Point, clipTo: Picture | null): PaintOp | null {
  if (tool.kind === 'eraser' || !clipTo) return { tool, regionId: null, points: [at] }
  const region = regionAt(clipTo, at)
  return region && { tool, regionId: region.id, points: [at] }
}

/** ctx 는 그림 좌표(0~1000)로 맞춰져 있어야 한다. fromIndex 부터의 새 점만 이어 그릴 수 있다. */
export function drawOp(ctx: CanvasRenderingContext2D, op: PaintOp, picture: Picture | null, fromIndex = 0): void {
  ctx.save()
  if (op.regionId && picture) clipToRegion(ctx, picture, op.regionId)

  const erasing = op.tool.kind === 'eraser'
  ctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over'
  ctx.strokeStyle = ctx.fillStyle = op.tool.kind === 'color' ? op.tool.color : '#000'
  ctx.lineWidth = erasing ? ERASER_WIDTH : COLOR_WIDTH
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
  const at = picture.regions.findIndex((r) => r.id === regionId)
  ctx.beginPath()
  addPath(ctx, picture.regions[at].points)
  ctx.clip()
  for (const above of picture.regions.slice(at + 1)) {
    ctx.beginPath()
    ctx.rect(0, 0, 1000, 1000)
    addPath(ctx, above.points)
    ctx.clip('evenodd')
  }
}

export function addPath(ctx: CanvasRenderingContext2D, points: Point[]): void {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
}
