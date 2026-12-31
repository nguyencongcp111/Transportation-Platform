import { expect, it } from 'vitest'
import { seatSize } from './seatSize'

it.each([
  [3, true, 100, 12],
  [4, true, 72, 12],
  [5, true, 60, 7],
  [5, false, 112, 28],
  [6, false, 92, 12],
])('%i cột, điện thoại %s: ghế rộng %i, cách %i', (columns, phone, width, column) => {
  expect(seatSize(columns, phone)).toMatchObject({ width, column })
})

it.each([3, 4, 5])('%i cột vừa điện thoại rộng 360', (columns) => {
  const { width, column } = seatSize(columns, true)
  expect(columns * width + (columns - 1) * column).toBeLessThanOrEqual(360 - 2 * 16)
})

it.each([5, 6])('%i cột vừa khung sơ đồ cạnh vé', (columns) => {
  const { width, column } = seatSize(columns, false)
  expect(columns * width + (columns - 1) * column).toBeLessThanOrEqual(765)
})
