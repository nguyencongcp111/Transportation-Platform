import { expect, it } from 'vitest'
import { addDays, daysBetween } from './tripRules'

// A date field sends years such as 0002 and 0020 while "2026" is being typed.
it.each([
  ['0002-12-20', '0003-01-19'],
  ['0020-12-20', '0021-01-19'],
  ['0202-12-20', '0203-01-19'],
  ['2026-12-20', '2027-01-19'],
])('30 ngày sau %s là %s', (from, to) => {
  expect(addDays(from, 30)).toBe(to)
  expect(daysBetween(from, to)).toBe(30)
})
