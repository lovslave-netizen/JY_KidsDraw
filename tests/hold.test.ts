import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Hold } from '../src/hold'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('다 누르기 전에 떼면 실행하지 않는다', () => {
  const done = vi.fn()
  const h = new Hold(1000, done)
  h.start()
  vi.advanceTimersByTime(999)
  h.cancel()
  vi.advanceTimersByTime(5000)
  expect(done).not.toHaveBeenCalled()
})

test('끝까지 누르면 한 번만 실행한다', () => {
  const done = vi.fn()
  const h = new Hold(1000, done)
  h.start()
  h.start()
  vi.advanceTimersByTime(5000)
  expect(done).toHaveBeenCalledTimes(1)
})
