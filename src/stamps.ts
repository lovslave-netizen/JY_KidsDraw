import type { Point } from './geometry'

export type StampId = 'star' | 'heart' | 'flower' | 'sun' | 'cloud'

export const STAMPS: [StampId, string][] = [
  ['star', '별'],
  ['heart', '하트'],
  ['flower', '꽃'],
  ['sun', '해'],
  ['cloud', '구름'],
]

/** 종이 좌표(0~1000)의 at 위치에 size 크기의 컬러 도장을 그린다. */
export function drawStamp(ctx: CanvasRenderingContext2D, stamp: StampId, at: Point, size: number): void {
  ctx.save()
  ctx.translate(at[0], at[1])
  const r = size / 2
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(3, size * 0.045)
  ctx.strokeStyle = '#37312B'

  if (stamp === 'star') {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2
      const d = i % 2 === 0 ? r : r * 0.46
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fillStyle = '#FDD835'
    ctx.fill()
    ctx.stroke()
  } else if (stamp === 'heart') {
    ctx.beginPath()
    ctx.moveTo(0, r * 0.85)
    ctx.bezierCurveTo(-r * 1.15, r * 0.15, -r * 1.0, -r * 0.9, 0, -r * 0.25)
    ctx.bezierCurveTo(r * 1.0, -r * 0.9, r * 1.15, r * 0.15, 0, r * 0.85)
    ctx.closePath()
    ctx.fillStyle = '#F06292'
    ctx.fill()
    ctx.stroke()
  } else if (stamp === 'flower') {
    ctx.fillStyle = '#FF80AB'
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2
      ctx.beginPath()
      ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.42, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2)
    ctx.fillStyle = '#FDD835'
    ctx.fill()
    ctx.stroke()
  } else if (stamp === 'sun') {
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = Math.max(4, size * 0.08)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65)
      ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2)
    ctx.fillStyle = '#FDD835'
    ctx.fill()
    ctx.lineWidth = Math.max(3, size * 0.045)
    ctx.strokeStyle = '#37312B'
    ctx.stroke()
  } else {
    // cloud
    ctx.fillStyle = '#81D4FA'
    ctx.beginPath()
    ctx.arc(-r * 0.45, r * 0.12, r * 0.42, 0, Math.PI * 2)
    ctx.arc(0, -r * 0.16, r * 0.5, 0, Math.PI * 2)
    ctx.arc(r * 0.46, r * 0.12, r * 0.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-r * 0.45, r * 0.12, r * 0.42, Math.PI * 0.5, Math.PI * 1.55)
    ctx.arc(0, -r * 0.16, r * 0.5, Math.PI * 1.05, Math.PI * 1.95)
    ctx.arc(r * 0.46, r * 0.12, r * 0.4, Math.PI * 1.45, Math.PI * 0.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  ctx.restore()
}
