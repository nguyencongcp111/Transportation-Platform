import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDraft, draftFor, newIdempotencyKey, readDraft, saveDraft, type Draft } from './draft'

const draft: Draft = {
  holdId: 'hold-1',
  key: 'k1',
  searched: { pickupStopId: 'p1', dropoffStopId: 'd1' },
  pickupStopId: 'p1',
  dropoffStopId: 'd1',
  passengers: { 'seat-A01': { fullName: 'Nguyễn Văn An', phone: '0901234567' } },
}

beforeEach(() => sessionStorage.clear())
afterEach(() => vi.restoreAllMocks())

it('giữ những gì đã nhập theo khách và chuyến', () => {
  saveDraft('user-1:trip-1', draft)
  expect(readDraft('user-1:trip-1')).toEqual(draft)
  expect(readDraft('user-2:trip-1')).toBeNull()
  clearDraft('user-1:trip-1')
  expect(readDraft('user-1:trip-1')).toBeNull()
})

it('dữ liệu hỏng hoặc trình duyệt chặn lưu trữ thì coi như chưa nhập', () => {
  saveDraft('user-1:trip-1', draft)
  const key = sessionStorage.key(0)!
  for (const broken of [
    '{',
    'null',
    '[]',
    '{"key":"k1"}',
    '{"key":"k","pickupStopId":"p","dropoffStopId":"d","passengers":{}}',
    '{"holdId":"h","key":"k","pickupStopId":"p","dropoffStopId":"d","passengers":{}}',
    '{"holdId":"h","key":"k","searched":{"pickupStopId":"p","dropoffStopId":"d"},"pickupStopId":"p","dropoffStopId":"d","passengers":{"s":null}}',
  ]) {
    sessionStorage.setItem(key, broken)
    expect(readDraft('user-1:trip-1')).toBeNull()
  }
  const blocked = () => {
    throw new DOMException('blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
  saveDraft('user-1:trip-1', draft)
  clearDraft('user-1:trip-1')
  expect(readDraft('user-1:trip-1')).toBeNull()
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

describe('draftFor', () => {
  const account = { fullName: 'Nguyễn Văn An', phone: null }
  const start = { holdId: 'hold-1', seatIds: ['a', 'b'], pickupStopId: 'p1', dropoffStopId: 'd1' }

  it('chưa nhập gì thì điền khách đầu tiên từ tài khoản', () => {
    const fresh = draftFor(null, start, account)
    expect(fresh).toMatchObject({ holdId: 'hold-1', pickupStopId: 'p1', dropoffStopId: 'd1' })
    expect(fresh.passengers).toEqual({ a: { fullName: 'Nguyễn Văn An', phone: '' } })
  })

  it('cùng lượt giữ thì giữ nguyên, kể cả khoá', () => {
    const saved = { ...draftFor(null, start, account), pickupStopId: 'p2' }
    expect(draftFor(saved, start, account)).toEqual(saved)
  })

  it('lượt giữ mới thì khoá mới, thông tin cũ còn nguyên', () => {
    const passengers = { b: { fullName: 'Bình', phone: '' } }
    const saved = { ...draftFor(null, start, account), passengers }
    const next = draftFor(saved, { ...start, holdId: 'hold-2', seatIds: ['b', 'c'] }, account)
    expect(next.key).not.toBe(saved.key)
    expect(next.holdId).toBe('hold-2')
    expect(next.passengers).toEqual(passengers)
  })

  it.each(['hold-1', 'hold-2'])(
    'tìm lại với bến khác thì theo bến mới, giữ tên khách (%s)',
    (holdId) => {
      const saved = { ...draftFor(null, start, account), pickupStopId: 'p2' }
      const again = { ...start, holdId, pickupStopId: 'p3' }
      const next = draftFor(saved, again, account)
      expect(next).toMatchObject({ pickupStopId: 'p3', dropoffStopId: 'd1' })
      expect(next.passengers).toEqual(saved.passengers)
      // The stops picked after that search are kept in turn.
      const picked = { ...next, dropoffStopId: 'd2' }
      expect(draftFor(picked, again, account)).toEqual(picked)
    },
  )

  it('lượt giữ mới, cùng bến đã tìm thì giữ bến khách đã chọn', () => {
    const saved = { ...draftFor(null, start, account), pickupStopId: 'p2' }
    expect(draftFor(saved, { ...start, holdId: 'hold-2' }, account).pickupStopId).toBe('p2')
  })

  it('đổi hết ghế thì lại điền khách đầu tiên', () => {
    const saved = draftFor(null, start, account)
    const next = draftFor(saved, { ...start, holdId: 'hold-2', seatIds: ['c'] }, account)
    expect(next.passengers.c).toEqual({ fullName: 'Nguyễn Văn An', phone: '' })
  })
})
