import { describe, expect, it } from 'vitest'
import { detail } from '@/areas/customer/trips/testData'
import { cleanPhone, formatPhone, passengerErrors, stopChoices } from './passengerRules'

describe('passengerErrors', () => {
  it('đòi họ tên cho mọi khách', () => {
    const errors = passengerErrors({ fullName: '  ', phone: '' }, { phoneRequired: false })
    expect(errors).toEqual({ fullName: 'Vui lòng nhập họ và tên.' })
  })

  it('khách đầu tiên phải có số điện thoại', () => {
    const passenger = { fullName: 'Nguyễn Văn An', phone: '' }
    expect(passengerErrors(passenger, { phoneRequired: true })).toEqual({
      phone: 'Vui lòng nhập số điện thoại.',
    })
    expect(passengerErrors(passenger, { phoneRequired: false })).toEqual({})
  })

  it('số điện thoại sai thì báo, kể cả khi không bắt buộc', () => {
    const errors = passengerErrors({ fullName: 'An', phone: '12345' }, { phoneRequired: false })
    expect(errors.phone).toMatch(/10–11 chữ số/)
  })

  it('nhận số viết có dấu cách', () => {
    expect(cleanPhone(' 090 123 4567')).toBe('0901234567')
    expect(cleanPhone('+84 90.123-4567')).toBe('0901234567')
    const passenger = { fullName: 'An', phone: '+84 90 123 4567' }
    expect(passengerErrors(passenger, { phoneRequired: true })).toEqual({})
  })
})

describe('stopChoices', () => {
  const stop = (stopId: string, time: string) => ({ stopId, name: stopId, time })
  const trip = detail({
    pickupPoints: [
      stop('p1', '2026-12-17T01:00:00Z'),
      stop('p2', '2026-12-17T02:00:00Z'),
      stop('p3', '2026-12-17T05:00:00Z'),
    ],
    dropoffPoints: [
      stop('d1', '2026-12-17T01:30:00Z'),
      stop('d2', '2026-12-17T03:00:00Z'),
      stop('d3', '2026-12-17T04:00:00Z'),
    ],
  })
  const ids = (stops: { stopId: string }[]) => stops.map((s) => s.stopId)

  it('giữ điểm đang chọn khi còn hợp lệ', () => {
    const choices = stopChoices(trip, 'p1', 'd3')
    expect([choices.pickupStopId, choices.dropoffStopId]).toEqual(['p1', 'd3'])
    expect(ids(choices.dropoffs)).toEqual(['d1', 'd2', 'd3'])
  })

  it('điểm trả luôn sau điểm đón', () => {
    const choices = stopChoices(trip, 'p2', 'd1')
    expect(ids(choices.dropoffs)).toEqual(['d2', 'd3'])
    expect(choices.dropoffStopId).toBe('d2')
  })

  it('bỏ điểm đón không còn điểm trả nào phía sau', () => {
    expect(ids(stopChoices(trip, 'p1', 'd1').pickups)).toEqual(['p1', 'p2'])
  })

  it('điểm lạ thì chọn điểm đầu tiên', () => {
    const choices = stopChoices(trip, 'x', 'y')
    expect([choices.pickupStopId, choices.dropoffStopId]).toEqual(['p1', 'd1'])
  })
})

it('hiện số điện thoại theo nhóm', () => {
  expect(formatPhone('0901234567')).toBe('0901 234 567')
  expect(formatPhone('+84 901234567')).toBe('0901 234 567')
  expect(formatPhone('02253123456')).toBe('0225 312 3456')
})
