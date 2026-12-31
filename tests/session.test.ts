import { expect, test } from 'vitest'
import type { PaintOp } from '../src/paint'
import { Session } from '../src/session'
import { startTrace } from '../src/trace'

const op: PaintOp = { tool: { kind: 'eraser' }, regionId: null, width: 72, points: [[1, 1]] }

test('그리던 그림이 방식별로 따로 남는다', () => {
  const s = new Session()
  s.get('bird', 'guided', 4).ops.push(op)
  s.get('bird', 'guided', 4).trace = { covered: [true, true, false, false], count: 2, done: false }
  s.get('bird', 'guided', 4).paintDone = true
  expect(s.get('bird', 'guided', 4)).toEqual({
    trace: { covered: [true, true, false, false], count: 2, done: false },
    ops: [op],
    paintDone: true,
  })
  expect(s.get('bird', 'free')).toEqual({ trace: startTrace(), ops: [], paintDone: false })
})

test('처음부터는 그 그림만 비운다', () => {
  const s = new Session()
  s.get('bird', 'free').ops.push(op)
  s.get('bird', 'free').paintDone = true
  s.get('dog', 'free').ops.push(op)
  expect(s.reset('bird', 'free')).toEqual({ trace: startTrace(), ops: [], paintDone: false })
  expect(s.get('bird', 'free').ops).toEqual([])
  expect(s.get('bird', 'free').paintDone).toBe(false)
  expect(s.get('dog', 'free').ops).toEqual([op])
})
