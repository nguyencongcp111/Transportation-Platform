import { expect, it } from 'vitest'
import { travelDateLabel } from './travelDate'

it.each([
  ['2026-12-30', 'Thứ Tư, 30/12/2026', 'T4, 30/12', '30/12/2026'],
  ['2027-01-03', 'Chủ Nhật, 03/01/2027', 'CN, 03/01', '03/01/2027'],
  ['2028-02-29', 'Thứ Ba, 29/02/2028', 'T3, 29/02', '29/02/2028'],
])('%s', (date, long, short, numeric) => {
  expect(travelDateLabel(date)).toEqual({ long, short, numeric })
})

it.each(['', 'abc', '2026-13-01', '2026-02-30', '2026-2-3', '20261230'])(
  '%j không phải ngày',
  (date) => {
    expect(travelDateLabel(date)).toBeNull()
  },
)
