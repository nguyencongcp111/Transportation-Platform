import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/ApiError'
import { formatCountdown, receiveHold, unavailableFrom, withMyHold } from './holds'
import { holdResponse, seatMap, withStatus } from './testData'

const status = (map: ReturnType<typeof seatMap>, code: string) =>
  map.seats.find((s) => s.seatCode === code)?.status

describe('withMyHold', () => {
  const hold = { ...holdResponse(['A01']), deadline: 0, payDeadline: 0 }

  it('ghế mình đang giữ hiện là trống để vẫn được chọn', () => {
    const map = withMyHold(withStatus(seatMap(), 'HELD', 'A01'), hold)
    expect(status(map, 'A01')).toBe('AVAILABLE')
  })

  it('ghế người khác giữ hoặc đã bán giữ nguyên', () => {
    const map = withMyHold(
      withStatus(withStatus(seatMap(), 'HELD', 'A01', 'A02'), 'SOLD', 'A03'),
      hold,
    )
    expect(status(map, 'A02')).toBe('HELD')
    expect(status(map, 'A03')).toBe('SOLD')
  })

  it('không có lượt giữ thì sơ đồ giữ nguyên', () => {
    const map = seatMap()
    expect(withMyHold(map, null)).toBe(map)
  })
})

describe('receiveHold', () => {
  const before = Date.parse('2026-12-16T03:05:00Z')
  const after = Date.parse('2026-12-16T03:10:01Z')

  it('đổi số giây còn lại thành mốc hết hạn trên đồng hồ của trang', () => {
    expect(receiveHold(holdResponse(), null, 5_000, before)?.deadline).toBe(605_000)
  })

  it('tải lại cùng lượt giữ thì đồng hồ không nhảy vì làm tròn giây', () => {
    const first = receiveHold(holdResponse(), null, 0, before)
    // 15.2 s later the server rounds 584.8 down to 584.
    const again = receiveHold(
      holdResponse(['A01'], { remainingSeconds: 584 }),
      first,
      15_200,
      before,
    )
    expect(again?.deadline).toBe(600_000)
  })

  it('máy vừa ngủ dậy thì theo số giây của server', () => {
    const first = receiveHold(holdResponse(), null, 0, before)
    // The page clock stood still for five minutes of sleep.
    const again = receiveHold(
      holdResponse(['A01'], { remainingSeconds: 290 }),
      first,
      10_000,
      before,
    )
    expect(again?.deadline).toBe(300_000)
  })

  it('lượt giữ mới thì đếm lại từ đầu', () => {
    const first = receiveHold(holdResponse(), null, 0, before)
    const next = receiveHold(holdResponse(['A02'], { holdId: 'hold-2' }), first, 1_000, before)
    expect(next?.deadline).toBe(601_000)
  })

  it('server báo không còn lượt giữ sau giờ hết hạn thì coi là vừa hết hạn', () => {
    const first = receiveHold(holdResponse(), null, 0, before)
    const ended = receiveHold(null, first, 10_000, after)
    expect(ended?.holdId).toBe('hold-1')
    expect(ended?.deadline).toBeLessThanOrEqual(9_000)
  })

  it('lượt giữ được bỏ ở tab khác thì chỉ là không còn', () => {
    const first = receiveHold(holdResponse(), null, 0, before)
    expect(receiveHold(null, first, 10_000, before)).toBeNull()
    expect(receiveHold(null, null, 10_000, after)).toBeNull()
  })
})

describe('unavailableFrom', () => {
  it('đọc danh sách ghế bị giành từ lỗi 409', () => {
    const seats = [{ tripSeatId: 'seat-A01', seatCode: 'A01' }]
    const error = new ApiError({
      status: 409,
      title: 'Conflict',
      code: 'SEAT_UNAVAILABLE',
      body: { unavailableSeats: seats },
    })
    expect(unavailableFrom(error)).toEqual(seats)
  })

  it('lỗi khác thì không có ghế nào', () => {
    expect(unavailableFrom(new ApiError({ status: 500, title: 'x' }))).toEqual([])
    expect(
      unavailableFrom(
        new ApiError({ status: 409, title: 'x', code: 'SEAT_UNAVAILABLE', body: null }),
      ),
    ).toEqual([])
    expect(unavailableFrom(new Error('x'))).toEqual([])
  })
})

it('định dạng đồng hồ', () => {
  expect([605, 600, 59, 0, -3].map(formatCountdown)).toEqual([
    '10:05',
    '10:00',
    '00:59',
    '00:00',
    '00:00',
  ])
})
