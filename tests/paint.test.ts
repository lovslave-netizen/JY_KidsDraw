import { expect, test } from 'vitest'
import { beginOp, drawOp, type PaintOp, type Tool } from '../src/paint'
import { pictures, regionAt } from '../src/pictures'

const dog = pictures[0]
const head = regionAt(dog, [480, 200])!.id
const red: Tool = { kind: 'color', color: '#E53935' }
const eraser: Tool = { kind: 'eraser' }

/** 불린 순서와 그때의 합성 방식을 적어 두는 캔버스 대역. */
function recorder() {
  const calls: string[] = []
  const ctx: Record<string, unknown> = { globalCompositeOperation: 'source-over' }
  for (const name of ['save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'rect', 'clip', 'arc', 'fill', 'stroke']) {
    ctx[name] = (rule?: unknown) => calls.push(name === 'clip' ? `clip:${rule}` : name === 'stroke' || name === 'fill' ? `${name}:${ctx.globalCompositeOperation}` : name)
  }
  return { calls, ctx: ctx as unknown as CanvasRenderingContext2D }
}
const count = (calls: string[], name: string) => calls.filter((c) => c === name).length

test('칸 안에서만 칠할 때는 시작한 칸을 기억한다', () => {
  expect(beginOp(red, [480, 200], dog)).toEqual({ tool: red, regionId: head, points: [[480, 200]] })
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
  const op: PaintOp = { tool: red, regionId: head, points: [[480, 200], [580, 200]] }
  drawOp(ctx, op, dog)
  expect(count(calls, 'clip:evenodd')).toBe(1)
  expect(calls.indexOf('clip:evenodd')).toBeLessThan(calls.indexOf('stroke:source-over'))
  expect(count(calls, 'save')).toBe(count(calls, 'restore'))
})

test('지우개는 칠한 것을 덜어낸다', () => {
  const { calls, ctx } = recorder()
  drawOp(ctx, { tool: eraser, regionId: null, points: [[0, 0], [50, 0]] }, dog)
  expect(calls).toContain('stroke:destination-out')
  expect(calls).not.toContain('clip:evenodd')
})

test('톡 찍기만 해도 동그라미가 남는다', () => {
  const { calls, ctx } = recorder()
  drawOp(ctx, { tool: red, regionId: null, points: [[10, 10]] }, null)
  expect(calls).toContain('arc')
  expect(calls).toContain('fill:source-over')
})
