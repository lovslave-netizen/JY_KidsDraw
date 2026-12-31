import { expect, test } from 'vitest'
import { beginOp, beginStamp, BRUSH_WIDTHS, drawOp, STAMP_SIZES, trimOutsidePaint, type PaintOp, type Tool } from '../src/paint'
import { pictures, regionAt } from '../src/pictures'

const dog = pictures[0]
const head = regionAt(dog, [480, 200])!.id
const red: Tool = { kind: 'color', color: '#E53935' }
const eraser: Tool = { kind: 'eraser' }

/** 불린 순서와 그때의 합성 방식·색상을 적어 두는 캔버스 대역. */
function recorder() {
  const calls: string[] = []
  const strokes: string[] = []
  const ctx: Record<string, unknown> = { globalCompositeOperation: 'source-over', strokeStyle: '', fillStyle: '' }
  for (const name of ['save', 'restore', 'translate', 'scale', 'rotate', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'clip', 'arc', 'fill', 'stroke']) {
    ctx[name] = (rule?: unknown) => {
      if (name === 'stroke') strokes.push(String(ctx.strokeStyle))
      calls.push(name === 'clip' ? `clip:${rule}` : name === 'stroke' || name === 'fill' ? `${name}:${ctx.globalCompositeOperation}` : name)
    }
  }
  return { calls, strokes, ctx: ctx as unknown as CanvasRenderingContext2D }
}
const count = (calls: string[], name: string) => calls.filter((c) => c === name).length

test('칸 안에서만 칠할 때는 시작한 칸을 기억한다', () => {
  expect(beginOp(red, [480, 200], dog)).toEqual({
    tool: red,
    regionId: head,
    width: BRUSH_WIDTHS.medium.color,
    points: [[480, 200]],
  })
})

test('칸 밖에서 시작하면 칠하지 않는다', () => {
  expect(beginOp(red, [5, 5], dog)).toBeNull()
})

test('자유롭게에서는 어디서나 칠한다', () => {
  expect(beginOp(red, [5, 5], null)?.regionId).toBeNull()
})

test('지우개는 칸과 상관없이 어디서나 지운다', () => {
  expect(beginOp(eraser, [5, 5], dog)?.regionId).toBeNull()
  expect(beginOp(eraser, [480, 200], dog)?.regionId).toBeNull()
})

test('칸이 있으면 칠하기 전에 구멍을 뺀 칸 모양으로 자른다', () => {
  const { calls, ctx } = recorder()
  const op: PaintOp = { tool: red, regionId: head, width: BRUSH_WIDTHS.medium.color, points: [[480, 200], [580, 200]] }
  drawOp(ctx, op, dog)
  expect(count(calls, 'clip:evenodd')).toBe(1)
  expect(calls.indexOf('clip:evenodd')).toBeLessThan(calls.indexOf('stroke:source-over'))
  expect(count(calls, 'save')).toBe(count(calls, 'restore'))
})

test('지우개는 칠한 것을 덜어낸다', () => {
  const { calls, ctx } = recorder()
  drawOp(ctx, { tool: eraser, regionId: null, width: BRUSH_WIDTHS.medium.eraser, points: [[0, 0], [50, 0]] }, dog)
  expect(calls).toContain('stroke:destination-out')
  expect(calls).not.toContain('clip:evenodd')
})

test('톡 찍기만 해도 동그라미가 남는다', () => {
  const { calls, ctx } = recorder()
  drawOp(ctx, { tool: red, regionId: null, width: BRUSH_WIDTHS.medium.color, points: [[10, 10]] }, null)
  expect(calls).toContain('arc')
  expect(calls).toContain('fill:source-over')
})

test('펜 크기에 따라 크레용과 지우개 굵기가 달라진다', () => {
  expect(beginOp(red, [10, 10], null, 'small')?.width).toBe(BRUSH_WIDTHS.small.color)
  expect(beginOp(red, [10, 10], null, 'medium')?.width).toBe(BRUSH_WIDTHS.medium.color)
  expect(beginOp(red, [10, 10], null, 'large')?.width).toBe(BRUSH_WIDTHS.large.color)
  expect(beginOp(eraser, [10, 10], null, 'small')?.width).toBe(BRUSH_WIDTHS.small.eraser)
  expect(beginOp(eraser, [10, 10], null, 'large')?.width).toBe(BRUSH_WIDTHS.large.eraser)
})

test('각 획은 그릴 당시의 굵기로 그려진다', () => {
  const { ctx } = recorder()
  const smallOp = beginOp(red, [10, 10], null, 'small')!
  smallOp.points.push([50, 10])
  drawOp(ctx, smallOp, null)
  expect(ctx.lineWidth).toBe(BRUSH_WIDTHS.small.color)

  const largeOp = beginOp(red, [10, 60], null, 'large')!
  largeOp.points.push([50, 60])
  drawOp(ctx, largeOp, null)
  expect(ctx.lineWidth).toBe(BRUSH_WIDTHS.large.color)
})

test('무지개 크레용은 이동하면서 여러 색으로 이어 그려진다', () => {
  const { strokes, ctx } = recorder()
  const rainbow: Tool = { kind: 'rainbow' }
  const op = beginOp(rainbow, [0, 0], null, 'medium')!
  op.points.push([400, 0])
  drawOp(ctx, op, null)
  expect(new Set(strokes).size).toBeGreaterThanOrEqual(10)
})

test('도장 스티커는 크기에 맞춰 찍히고 source-over로 그려진다', () => {
  const { calls, ctx } = recorder()
  const small = beginStamp('star', [200, 300], 'small')
  const large = beginStamp('heart', [500, 500], 'large')
  expect(small.size).toBe(STAMP_SIZES.small)
  expect(large.size).toBe(STAMP_SIZES.large)
  expect(large.size).toBeGreaterThan(small.size)
  drawOp(ctx, small, null)
  expect(calls).toContain('fill:source-over')
})

test('trimOutsidePaint 는 destination-in 단일 패스로 그림 안쪽 칠만 남기고 바깥을 지운다', () => {
  const { calls, ctx } = recorder()
  trimOutsidePaint(ctx, dog)
  expect(count(calls, 'fill:destination-in')).toBe(1)
  expect(calls).not.toContain('stroke:destination-in')
  expect(count(calls, 'save')).toBe(count(calls, 'restore'))
})
