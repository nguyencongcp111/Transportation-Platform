import { expect, it } from 'vitest'
import { steadyDeadline } from './deadline'

it('không nhảy vì làm tròn giây', () => {
  expect(steadyDeadline(null, 600, 5_000)).toBe(605_000)
  // 900 ms off: the server rounded down.
  expect(steadyDeadline(600_000, 584, 15_100)).toBe(600_000)
  // 5 s off: the device slept, or the server moved the deadline.
  expect(steadyDeadline(600_000, 580, 15_000)).toBe(595_000)
})
