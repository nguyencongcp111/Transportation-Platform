import { expect, it } from 'vitest'
import { amenitiesOf, highlights } from './compareTrips'
import { trip } from './testData'

it('gộp tiện ích không trùng', () => {
  expect(amenitiesOf(trip())).toEqual(['Wifi', 'nước uống', 'chăn'])
  const plain = { seatClassId: 'c', name: 'Thường', amenities: null, price: 1 }
  expect(amenitiesOf(trip({ seatClasses: [plain] }))).toEqual([])
})

it('đánh dấu rẻ nhất và nhanh nhất', () => {
  const a = trip({ tripId: 'a', priceFrom: 100, durationMinutes: 200 })
  const b = trip({ tripId: 'b', priceFrom: 100, durationMinutes: 150 })
  const c = trip({ tripId: 'c', priceFrom: 300, durationMinutes: 180 })
  expect(highlights([a, b, c])).toEqual({ cheapest: ['a', 'b'], fastest: ['b'] })
})

it('bằng nhau hết thì không đánh dấu', () => {
  expect(highlights([trip({ tripId: 'a' }), trip({ tripId: 'b' })])).toEqual({
    cheapest: [],
    fastest: [],
  })
})
