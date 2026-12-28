import { afterEach, expect, it, vi } from 'vitest'
import {
  clearPendingSelection,
  readPendingSeatCodes,
  readPendingSelection,
  savePendingSelection,
} from './pendingSelection'

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
})

it('nhớ ghế theo từng chuyến', () => {
  savePendingSelection('t1', ['a', 'b'])
  expect(readPendingSelection('t1')).toEqual(['a', 'b'])
  expect(readPendingSelection('t2')).toEqual([])
  clearPendingSelection('t1')
  expect(readPendingSelection('t1')).toEqual([])
})

it('nhớ mã ghế cùng lựa chọn, xoá thì mất cả hai', () => {
  savePendingSelection('t1', ['a', 'b'], ['A05', 'A06'])
  expect(readPendingSelection('t1')).toEqual(['a', 'b'])
  expect(readPendingSeatCodes('t1')).toEqual(['A05', 'A06'])
  expect(readPendingSeatCodes('t2')).toEqual([])
  clearPendingSelection('t1')
  expect(readPendingSelection('t1')).toEqual([])
  expect(readPendingSeatCodes('t1')).toEqual([])
})

it('dữ liệu hỏng thì coi như chưa chọn', () => {
  for (const broken of ['{', '{"a":1}', '[1,null]', 'null']) {
    sessionStorage.setItem('pending-seats:t1', broken)
    expect(readPendingSelection('t1')).toEqual([])
  }
})

it('trình duyệt chặn bộ nhớ thì không lỗi', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(() => savePendingSelection('t1', ['a'])).not.toThrow()
  expect(readPendingSelection('t1')).toEqual([])
})
