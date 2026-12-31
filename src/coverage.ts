import { pointInPolygon, type Point } from './geometry'
import { isStampOp, type PaintOp } from './paint'
import type { Picture } from './pictures'

export const PAINT_COMPLETE_RATIO = 0.95

const PAPER_SIZE = 1000

/** 그림 안쪽 칸(regions)이 얼마나 칠해졌는지 100×100 격자로 빠르게 추적한다. */
export class PaintCoverage {
  readonly total: number
  private readonly grid: number
  private readonly cell: number
  private readonly inside: Uint8Array
  private readonly filledMask: Uint8Array
  private filledCount = 0

  constructor(picture: Picture | null, gridSize = 100) {
    this.grid = gridSize
    this.cell = PAPER_SIZE / gridSize
    const len = gridSize * gridSize
    this.inside = new Uint8Array(len)
    this.filledMask = new Uint8Array(len)

    if (!picture || !picture.regions.length) {
      this.total = 0
      return
    }

    let total = 0
    for (const region of picture.regions) {
      let minX = PAPER_SIZE
      let minY = PAPER_SIZE
      let maxX = 0
      let maxY = 0
      for (const ring of region.rings) {
        for (const [x, y] of ring) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
      const x0 = Math.max(0, Math.floor(minX / this.cell))
      const x1 = Math.min(gridSize - 1, Math.floor(maxX / this.cell))
      const y0 = Math.max(0, Math.floor(minY / this.cell))
      const y1 = Math.min(gridSize - 1, Math.floor(maxY / this.cell))

      for (let gy = y0; gy <= y1; gy++) {
        const py = (gy + 0.5) * this.cell
        const row = gy * gridSize
        for (let gx = x0; gx <= x1; gx++) {
          const idx = row + gx
          if (this.inside[idx]) continue
          const px = (gx + 0.5) * this.cell
          let hits = 0
          for (const ring of region.rings) {
            if (pointInPolygon([px, py], ring)) hits++
          }
          if (hits % 2 === 1) {
            this.inside[idx] = 1
            total++
          }
        }
      }
    }
    this.total = total
  }

  get filled(): number {
    return this.filledCount
  }

  get ratio(): number {
    return this.total > 0 ? this.filledCount / this.total : 0
  }

  get done(): boolean {
    return this.total > 0 && this.ratio >= PAINT_COMPLETE_RATIO
  }

  reset(): void {
    this.filledMask.fill(0)
    this.filledCount = 0
  }

  applySegment(from: Point, to: Point, radius: number, erase: boolean): boolean {
    if (this.total === 0 || radius <= 0) return false
    const minX = Math.min(from[0], to[0]) - radius
    const maxX = Math.max(from[0], to[0]) + radius
    const minY = Math.min(from[1], to[1]) - radius
    const maxY = Math.max(from[1], to[1]) + radius

    const x0 = Math.max(0, Math.floor(minX / this.cell))
    const x1 = Math.min(this.grid - 1, Math.floor(maxX / this.cell))
    const y0 = Math.max(0, Math.floor(minY / this.cell))
    const y1 = Math.min(this.grid - 1, Math.floor(maxY / this.cell))

    const rSq = radius * radius
    const target = erase ? 0 : 1
    for (let gy = y0; gy <= y1; gy++) {
      const py = (gy + 0.5) * this.cell
      const row = gy * this.grid
      for (let gx = x0; gx <= x1; gx++) {
        const idx = row + gx
        if (!this.inside[idx] || this.filledMask[idx] === target) continue
        const px = (gx + 0.5) * this.cell
        if (distSqToSegment(px, py, from, to) <= rSq) {
          this.filledMask[idx] = target
          this.filledCount += erase ? -1 : 1
        }
      }
    }
    return this.done
  }

  applyStamp(at: Point, size: number): boolean {
    return this.applySegment(at, at, size * 0.45, false)
  }

  applyOp(op: PaintOp): boolean {
    if (isStampOp(op)) return this.applyStamp(op.at, op.size)
    const erase = op.tool.kind === 'eraser'
    const radius = op.width / 2
    if (op.points.length === 1) {
      return this.applySegment(op.points[0], op.points[0], radius, erase)
    }
    for (let i = 1; i < op.points.length; i++) {
      this.applySegment(op.points[i - 1], op.points[i], radius, erase)
    }
    return this.done
  }
}

function distSqToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const lenSq = dx * dx + dy * dy
  let t = 0
  if (lenSq > 0) {
    t = ((px - a[0]) * dx + (py - a[1]) * dy) / lenSq
    if (t < 0) t = 0
    else if (t > 1) t = 1
  }
  const ex = a[0] + t * dx - px
  const ey = a[1] + t * dy - py
  return ex * ex + ey * ey
}
