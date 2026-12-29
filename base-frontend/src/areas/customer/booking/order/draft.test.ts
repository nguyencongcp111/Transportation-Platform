import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearDraft, newIdempotencyKey, readDraft, saveDraft, type Draft } from './draft'

const draft: Draft = {
  key: 'k1',
  pickupStopId: 'p1',
  dropoffStopId: 'd1',
  passengers: { 'seat-A01': { fullName: 'Nguyễn Văn An', phone: '0901234567' } },
}

beforeEach(() => sessionStorage.clear())
afterEach(() => vi.restoreAllMocks())

it('giữ những gì đã nhập theo lượt giữ', () => {
  saveDraft('hold-1', draft)
  expect(readDraft('hold-1')).toEqual(draft)
  expect(readDraft('hold-2')).toBeNull()
  clearDraft('hold-1')
  expect(readDraft('hold-1')).toBeNull()
})

it('dữ liệu hỏng hoặc trình duyệt chặn lưu trữ thì coi như chưa nhập', () => {
  saveDraft('hold-1', draft)
  const key = sessionStorage.key(0)!
  for (const broken of [
    '{',
    'null',
    '[]',
    '{"key":"k1"}',
    '{"key":"k","pickupStopId":"p","dropoffStopId":"d","passengers":{"s":null}}',
  ]) {
    sessionStorage.setItem(key, broken)
    expect(readDraft('hold-1')).toBeNull()
  }
  const blocked = () => {
    throw new DOMException('blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
  saveDraft('hold-1', draft)
  clearDraft('hold-1')
  expect(readDraft('hold-1')).toBeNull()
})

it('khoá là UUID kể cả khi thiếu randomUUID', () => {
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    throw new TypeError('not a function')
  })
  const keys = [newIdempotencyKey(), newIdempotencyKey()]
  for (const key of keys) {
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  }
  expect(keys[0]).not.toBe(keys[1])
})
