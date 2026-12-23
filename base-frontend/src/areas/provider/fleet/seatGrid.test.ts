import { expect, it } from 'vitest'
import {
  addToCol,
  addToRow,
  gridProblem,
  newGrid,
  removeFromCol,
  removeFromRow,
  removeSeat,
  renameSeat,
  resize,
  seatCodes,
  type GridDraft,
} from './seatGrid'
import { cleanSeatName, seatNameError } from './seatNames'

const codeAt = (d: GridDraft, row: number, col: number) =>
  seatCodes(d).find((s) => s.row === row && s.col === col)?.seatCode

it('đánh số theo hàng rồi cột, bỏ qua ô trống', () => {
  let d = newGrid(8, 4)
  d = removeSeat(removeSeat(removeSeat(d, 1, 4), 8, 2), 8, 3)
  expect(d.count).toBe(29)
  expect(codeAt(d, 1, 3)).toBe('A03')
  expect(codeAt(d, 2, 1)).toBe('A04')
  expect(codeAt(d, 8, 4)).toBe('A29')
})

it('ghế đã đổi tên giữ tên và vẫn chiếm số', () => {
  const d = renameSeat(removeSeat(newGrid(8, 4), 1, 4), 2, 3, ' VIP  06 ')
  expect(codeAt(d, 2, 3)).toBe('VIP 06')
  expect(codeAt(d, 2, 4)).toBe('A07')
})

it('đặt lại đúng tên tự đánh thì ghế lại theo số thứ tự', () => {
  const d = renameSeat(renameSeat(newGrid(2, 2), 1, 2, 'VIP'), 1, 2, 'a02')
  expect(codeAt(removeSeat(d, 1, 1), 1, 2)).toBe('A01')
})

it('giảm số ghế thì bớt từ cuối, tăng thì lấp ô trống đầu tiên', () => {
  const d = resize(newGrid(8, 4), { count: 29 })
  expect(seatCodes(d).at(-1)).toEqual({ row: 8, col: 1, seatCode: 'A29' })
  expect(codeAt(resize(removeSeat(d, 1, 4), { count: 29 }), 1, 4)).toBe('A04')
})

it('vượt số ghế tối đa thì báo lỗi, thêm hàng lại thì hết', () => {
  const small = resize(newGrid(8, 4), { rows: 7 })
  expect(gridProblem(small)).toBe(
    '32 ghế vượt quá tối đa 28 ghế (7 hàng × 4 cột). Giảm số ghế hoặc thêm hàng, cột.',
  )
  const back = resize(small, { rows: 8 })
  expect(gridProblem(back)).toBeNull()
  expect(back.seats).toHaveLength(32)
})

it('bớt hàng, cột của sơ đồ có lối đi thì không lấp ghế vào lối đi', () => {
  const rows = [1, 2, 3, 4, 5, 6, 7, 8]
  const aisle = rows.reduce((d, row) => removeSeat(d, row, 3), newGrid(8, 5))
  const narrower = resize(aisle, { cols: 4 })
  expect(narrower.seats.filter((s) => s.col === 3)).toEqual([])
  expect(narrower.count).toBe(24)
  expect(gridProblem(narrower)).toBeNull()

  const back = resize(narrower, { cols: 5 })
  expect(back.seats.filter((s) => s.col === 3)).toEqual([])
  expect(back.count).toBe(24)

  const lastRowFull = rows.slice(0, 7).reduce((d, row) => removeSeat(d, row, 3), newGrid(8, 4))
  const shorter = resize(lastRowFull, { rows: 7 })
  expect(shorter.seats.filter((s) => s.col === 3)).toEqual([])
  expect(shorter.count).toBe(21)
})

it('bớt, thêm ghế theo hàng và cột', () => {
  const d = removeFromRow(newGrid(2, 3), 1)
  expect(d.seats).not.toContainEqual({ row: 1, col: 3 })
  expect(addToRow(d, 1).count).toBe(6)
  expect(removeFromCol(newGrid(2, 3), 1).seats).not.toContainEqual({ row: 2, col: 1 })
  expect(addToCol(removeFromCol(newGrid(2, 3), 1), 1).count).toBe(6)
  expect(addToRow(newGrid(2, 3), 1).count).toBe(6)
})

it('số tự đánh trùng tên đã đặt thì báo', () => {
  const d = resize(renameSeat(newGrid(8, 4), 1, 1, 'a33'), { rows: 9, count: 33 })
  expect(gridProblem(d)).toBe('Có hai ghế cùng tên “A33”.')
})

it('không có ghế nào', () => {
  expect(gridProblem(resize(newGrid(1, 1), { count: 0 }))).toBe('Sơ đồ cần ít nhất 1 ghế.')
})

it('kiểm tra tên ghế', () => {
  const invalid = 'Tên ghế gồm 1–10 chữ, số, dấu cách, dấu chấm hoặc gạch ngang.'
  expect(seatNameError('', [])).toBe(invalid)
  expect(seatNameError('A,1', [])).toBe(invalid)
  expect(seatNameError('12345678901', [])).toBe(invalid)
  expect(seatNameError('vip  1', ['VIP 1'])).toBe('Tên ghế này đã có trong sơ đồ.')
  expect(seatNameError('Ghế 1', ['A01'])).toBeNull()
  expect(cleanSeatName(' vip  06 ')).toBe('vip 06')
})
