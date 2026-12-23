import { expect, it } from 'vitest'
import {
  DEFAULT_FILTERS,
  filterCount,
  readFilters,
  toApiParams,
  writeFilters,
  type TripFilterValues,
} from './tripFilters'

const filters: TripFilterValues = {
  providers: ['p1', 'p2'],
  category: 'LIMOUSINE',
  time: 'morning',
  priceMin: 100_000,
  priceMax: 300_000,
  sort: 'PRICE_ASC',
}

it('đọc và ghi URL giữ nguyên giá trị', () => {
  const params = writeFilters(new URLSearchParams('origin=a'), filters)
  expect(params.get('origin')).toBe('a')
  expect(readFilters(params)).toEqual(filters)
  expect(writeFilters(params, DEFAULT_FILTERS).toString()).toBe('origin=a')
})

it('bỏ qua giá trị lạ trong URL', () => {
  const params = new URLSearchParams('category=PLANE&time=x&priceMin=abc&priceMax=-5&sort=x')
  expect(readFilters(params)).toEqual(DEFAULT_FILTERS)
  // A reversed range would only make the server refuse the search.
  expect(readFilters(new URLSearchParams('priceMin=5&priceMax=1'))).toEqual(DEFAULT_FILTERS)
})

it('khung giờ buổi tối không gửi departureTo', () => {
  expect(toApiParams({ ...DEFAULT_FILTERS, time: 'evening' })).toEqual([
    ['departureFrom', '18:00'],
    ['sort', 'DEPARTURE_ASC'],
  ])
})

it('đếm bộ lọc đang dùng, không tính sắp xếp', () => {
  expect(filterCount(filters)).toBe(4)
  expect(filterCount({ ...DEFAULT_FILTERS, sort: 'PRICE_ASC' })).toBe(0)
})
