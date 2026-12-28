import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useCountdown } from './useCountdown'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))

it('đếm lùi mỗi giây, quá mốc hết hạn một giây thì âm', () => {
  const deadline = performance.now() + 3_000
  const { result } = renderHook(() => useCountdown(deadline))
  expect(result.current).toBe(3)
  advance(1_000)
  expect(result.current).toBe(2)
  advance(2_000)
  // The server rounds down, so 0 is shown for one more second before the hold counts as over.
  expect(result.current).toBe(0)
  advance(1_000)
  expect(result.current).toBeLessThan(0)
})

it('không có lượt giữ thì null và không chạy đồng hồ', () => {
  const { result } = renderHook(() => useCountdown(null))
  expect(result.current).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})

it('mốc mới thì đếm theo mốc mới', () => {
  const start = performance.now()
  const { result, rerender } = renderHook(({ deadline }) => useCountdown(deadline), {
    initialProps: { deadline: start + 10_000 },
  })
  advance(2_000)
  rerender({ deadline: start + 302_000 })
  expect(result.current).toBe(300)
})
