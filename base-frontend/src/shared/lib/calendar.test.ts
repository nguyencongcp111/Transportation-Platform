import { expect, it } from 'vitest'
import { monthGrid, shiftMonth } from './calendar'

it('tháng 12/2026 bắt đầu thứ Ba', () => {
  const weeks = monthGrid(2026, 12)
  expect(weeks).toHaveLength(5)
  expect(weeks[0]).toEqual([null, 1, 2, 3, 4, 5, 6])
  expect(weeks[4]).toEqual([28, 29, 30, 31, null, null, null])
})

it('tháng 6/2026 bắt đầu thứ Hai', () => {
  expect(monthGrid(2026, 6)[0]).toEqual([1, 2, 3, 4, 5, 6, 7])
})

it('tháng 2/2026 bắt đầu Chủ nhật', () => {
  const weeks = monthGrid(2026, 2)
  expect(weeks[0]).toEqual([null, null, null, null, null, null, 1])
  expect(weeks.at(-1)).toEqual([23, 24, 25, 26, 27, 28, null])
})

it('qua năm', () => {
  expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
  expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
})
