import { expect, it } from 'vitest'
import { passengersFrom, withDepartureDate } from './searchParams'

it('đổi ngày giữ bộ lọc, bỏ nhà xe', () => {
  const before = new URLSearchParams(
    'origin=a&destination=b&date=2026-12-17&passengers=2&sort=PRICE_ASC&category=LIMOUSINE&provider=p1&provider=p2',
  )
  const after = withDepartureDate(before, '2026-12-20')
  expect(after.get('date')).toBe('2026-12-20')
  expect(after.getAll('provider')).toEqual([])
  expect(after.get('sort')).toBe('PRICE_ASC')
  expect(after.get('category')).toBe('LIMOUSINE')
  expect(after.get('origin')).toBe('a')
  expect(before.get('date')).toBe('2026-12-17')
  expect(before.getAll('provider')).toEqual(['p1', 'p2'])
})

it.each([
  ['1', 1],
  ['5', 5],
  ['0', null],
  ['6', null],
  ['2.0', null],
  ['', null],
  ['abc', null],
])('số khách %j đọc ra %s', (given, count) => {
  expect(passengersFrom(new URLSearchParams({ passengers: given }))).toBe(count)
})

it('không có số khách thì không đoán', () => {
  expect(passengersFrom(new URLSearchParams())).toBeNull()
})
