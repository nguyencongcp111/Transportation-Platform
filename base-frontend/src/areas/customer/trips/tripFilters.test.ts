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
  providers: ['00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a002'],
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
  const params = new URLSearchParams(
    'provider=abc&category=PLANE&time=x&priceMin=abc&priceMax=-5&sort=x',
  )
  expect(readFilters(params)).toEqual(DEFAULT_FILTERS)
  // A reversed range would only make the server refuse the search.
  expect(readFilters(new URLSearchParams('priceMin=5&priceMax=1'))).toEqual(DEFAULT_FILTERS)
})

it('bỏ nhà xe trùng và giới hạn 50 nhà xe như API', () => {
  const ids = Array.from(
    { length: 60 },
    (_, i) => `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
  )
  const params = new URLSearchParams([ids[0], ...ids].map((id) => ['provider', id]))
  expect(readFilters(params).providers).toEqual(ids.slice(0, 50))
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
