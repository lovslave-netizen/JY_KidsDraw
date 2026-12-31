import { expect, test } from 'vitest'
import { SinglePointer } from '../src/pointer'

test('첫 손가락이 닿아 있는 동안 다른 손가락은 무시한다', () => {
  const p = new SinglePointer()
  expect(p.down(1)).toBe(true)
  expect(p.down(2)).toBe(false)
  expect(p.move(2)).toBe(false)
  expect(p.end(2)).toBe(false)
  expect(p.move(1)).toBe(true)
})

test('첫 손가락이 떨어지거나 취소되면 새 손가락을 받는다', () => {
  const p = new SinglePointer()
  p.down(1)
  expect(p.end(1)).toBe(true)
  expect(p.move(1)).toBe(false)
  expect(p.down(2)).toBe(true)
})
