import { expect, it } from 'vitest'
import { reconcileSelection, seatCount, selectionTotal, toggleSeat } from './seatSelection'
import { seatMap, withStatus } from './testData'

const map = seatMap()
const seat = (code: string) => map.seats.find((s) => s.seatCode === code)!
const id = (code: string) => `seat-${code}`

it('chọn rồi bỏ chọn một ghế trống', () => {
  const picked = toggleSeat([], seat('A01'), 5)
  expect(picked).toEqual({ selected: [id('A01')] })
  expect(toggleSeat(picked.selected, seat('A01'), 5)).toEqual({ selected: [] })
})

it('giữ thứ tự theo lần bấm', () => {
  const first = toggleSeat([], seat('A03'), 5)
  expect(toggleSeat(first.selected, seat('A01'), 5).selected).toEqual([id('A03'), id('A01')])
})

it('không chọn được ghế đang giữ hoặc đã bán', () => {
  const held = { ...seat('A02'), status: 'HELD' as const }
  const sold = { ...seat('A03'), status: 'SOLD' as const }
  expect(toggleSeat([id('A01')], held, 5)).toEqual({
    selected: [id('A01')],
    refused: 'NOT_AVAILABLE',
  })
  expect(toggleSeat([], sold, 5)).toEqual({ selected: [], refused: 'NOT_AVAILABLE' })
})

it('chặn ghế thứ sáu', () => {
  const five = ['A01', 'A02', 'A03', 'A04', 'B01'].map(id)
  expect(toggleSeat(five, seat('B02'), 5)).toEqual({ selected: five, refused: 'LIMIT_REACHED' })
})

it('bỏ chọn vẫn được khi đã đủ giới hạn', () => {
  const five = ['A01', 'A02', 'A03', 'A04', 'B01'].map(id)
  expect(toggleSeat(five, seat('A02'), 5)).toEqual({
    selected: ['A01', 'A03', 'A04', 'B01'].map(id),
  })
})

it('tổng tiền cộng giá từng ghế', () => {
  expect(selectionTotal(map.seats, [id('A01'), id('B01')])).toBe(470000)
  expect(selectionTotal(map.seats, [])).toBe(0)
})

it('bỏ ghế bị người khác lấy và trả về ghế đó', () => {
  const next = withStatus(map, 'HELD', 'A01')
  const result = reconcileSelection([id('A01'), id('B01')], next)
  expect(result.selected).toEqual([id('B01')])
  expect(result.lost.map((s) => s.seatCode)).toEqual(['A01'])
})

it('bỏ ghế không còn trong sơ đồ mà không báo', () => {
  expect(reconcileSelection([id('A01'), 'seat-gone'], map)).toEqual({
    selected: [id('A01')],
    lost: [],
  })
})

it('chuyến hết bán thì bỏ hết lựa chọn', () => {
  expect(reconcileSelection([id('A01')], seatMap({ onSale: false }))).toEqual({
    selected: [],
    lost: [],
  })
})

it('không đổi gì thì trả lại đúng lựa chọn cũ', () => {
  const selected = [id('A01')]
  expect(reconcileSelection(selected, map)).toEqual({ selected, lost: [] })
})

it.each([
  [2, 2, '2/2 ghế'],
  [0, 2, '0/2 ghế'],
  [3, 2, '3 ghế'],
  [2, null, '2 ghế'],
])('%i ghế, %s khách', (count, passengers, text) => {
  expect(seatCount(count, passengers)).toBe(text)
})
