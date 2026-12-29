import { act, screen, waitFor, within } from '@testing-library/react'
import { focusManager } from '@tanstack/react-query'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { detail, STOP_A, STOP_B } from '@/areas/customer/trips/testData'
import { bookingResponse } from '@/areas/customer/booking/order/testData'
import { holdResponse } from '@/areas/customer/booking/testData'
import { bookingServer, noContent } from '@/test/bookingServer'

const TRIP = '/trips/11111111-1111-1111-1111-111111111111'
const SEARCH = `?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}&passengers=2`
const URL = `${TRIP}/details${SEARCH}`

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const seat = (code: string) => within(screen.getByRole('group', { name: new RegExp(`^${code}`) }))
const name = (code: string) => seat(code).getByRole('textbox', { name: 'Họ và tên' })
const phone = (code: string) => seat(code).getByRole('textbox', { name: /^Số điện thoại/ })
const formReady = () => screen.findByRole('button', { name: 'Xem lại đơn' })
const pickupOf = (name: RegExp) => screen.getByRole('radio', { name })

const twoSeats = (overrides = {}) =>
  bookingServer({ hold: holdResponse(['A01', 'A02'], overrides) })
const open = (server = twoSeats(), url = URL) => ({
  server,
  ...renderRoute(url, { ...server, signedInAs: 'customer' }),
})
type View = ReturnType<typeof open>

async function fill({ user }: View) {
  await formReady()
  await user.type(phone('A01'), '0901 234 567')
  await user.type(name('A02'), 'Trần Thị Bình')
}
async function review(view: View) {
  await fill(view)
  await view.user.click(button('Xem lại đơn'))
  await screen.findByRole('heading', { name: 'Xem lại đơn' })
}
const at = ({ router }: View, path: string) =>
  waitFor(() => expect(router.state.location.pathname).toBe(path))

// The page is loaded on demand; in a full run that alone can outlast the wait of the first test.
beforeAll(async () => void (await import('./BookingDetailsPage')), 30_000)

afterEach(() => {
  act(() => focusManager.setFocused(undefined))
  vi.useRealTimers()
  sessionStorage.clear()
})

it('đang giữ đúng ghế thì Tiếp tục mở bước 2', async () => {
  const view = open(undefined, TRIP + SEARCH)
  await screen.findByRole('timer')
  await view.user.click(button('Tiếp tục'))
  await at(view, `${TRIP}/details`)
  expect(view.router.state.location.search).toBe(SEARCH)
  await formReady()
  const steps = within(screen.getByRole('list', { name: 'Các bước đặt vé' }))
  expect(steps.getByText('Thông tin').closest('li')).toHaveAttribute('aria-current', 'step')
})

it('chọn sẵn điểm đã tìm và điền sẵn khách đầu tiên', async () => {
  open()
  await formReady()
  expect(pickupOf(/08:00 Bến xe Mỹ Đình/)).toBeChecked()
  expect(pickupOf(/08:30 Bến xe Giáp Bát/)).not.toBeChecked()
  expect(pickupOf(/10:30 Bến xe Niệm Nghĩa/)).toBeChecked()
  expect(name('A01')).toHaveValue('Nguyễn Văn An')
  expect(name('A02')).toHaveValue('')
  expect(phone('A02')).toHaveAccessibleName('Số điện thoại (không bắt buộc)')
})

it('đổi điểm đón thì vé đổi giờ và tên điểm theo', async () => {
  const { user } = open()
  await formReady()
  await user.click(pickupOf(/Bến xe Giáp Bát/))
  const ticket = within(screen.getByRole('region', { name: 'Vé của bạn' }))
  expect(ticket.getByText('08:30')).toBeInTheDocument()
  expect(ticket.getByText('Bến xe Giáp Bát')).toBeInTheDocument()
  expect(ticket.getByText(/2 giờ/)).toBeInTheDocument()
})

it('báo lỗi tại ô và đưa con trỏ tới ô lỗi đầu tiên', async () => {
  const { user, server } = open()
  await formReady()
  await user.type(phone('A01'), '0901234567')
  await user.click(button('Xem lại đơn'))
  expect(name('A02')).toHaveFocus()
  expect(name('A02')).toHaveAccessibleDescription('Vui lòng nhập họ và tên.')
  expect(phone('A01')).not.toHaveAttribute('aria-invalid', 'true')
  expect(screen.queryByRole('heading', { name: 'Xem lại đơn' })).not.toBeInTheDocument()
  expect(server.called('POST', '/bookings')).toEqual([])
  await user.type(name('A02'), 'B')
  expect(name('A02')).not.toHaveAccessibleDescription()
})

it('xem lại rồi mới tạo đơn', async () => {
  const view = open()
  const { user, server } = view
  await review(view)
  expect(screen.getByText('Trần Thị Bình')).toBeInTheDocument()
  expect(screen.getByText('0901 234 567')).toBeInTheDocument()
  expect(screen.getByText('Không có số điện thoại')).toBeInTheDocument()
  expect(server.called('POST', '/bookings')).toEqual([])

  await user.click(button('Sửa'))
  await formReady()
  expect(name('A02')).toHaveValue('Trần Thị Bình')
  await user.click(button('Xem lại đơn'))
  await user.click(await screen.findByRole('button', { name: 'Xác nhận và thanh toán' }))
  await at(view, '/bookings/booking-1')
  const sent = server.called('POST', '/bookings').filter((c) => !c.url.endsWith('/payments'))
  expect(sent).toHaveLength(1)
  expect(sent[0].body).toEqual({
    holdId: 'hold-1',
    pickupStopId: STOP_A.stopId,
    dropoffStopId: STOP_B.stopId,
    passengers: [
      { tripSeatId: 'seat-A01', fullName: 'Nguyễn Văn An', phone: '0901234567' },
      { tripSeatId: 'seat-A02', fullName: 'Trần Thị Bình', phone: null },
    ],
  })
  expect(JSON.stringify({ ...sessionStorage })).not.toContain('Trần Thị Bình')
})

it('nút Quay lại của trình duyệt ở màn xem lại đưa về form', async () => {
  const view = open()
  await review(view)
  await act(() => view.router.navigate(-1))
  await formReady()
  expect(name('A02')).toHaveValue('Trần Thị Bình')
})

it('mất phản hồi rồi bấm lại vẫn dùng một khoá', async () => {
  const view = open()
  const { user, server } = view
  await review(view)
  server.onCreate = () => {
    server.onCreate = null
    throw new TypeError('Failed to fetch')
  }
  await user.click(button('Xác nhận và thanh toán'))
  expect(await screen.findByRole('alert')).toHaveTextContent(/^Chưa tạo được đơn\./)
  await user.click(button('Xác nhận và thanh toán'))
  await at(view, '/bookings/booking-1')
  const keys = server.calls.flatMap((c) => (c.key ? [c.key] : []))
  expect(keys).toHaveLength(2)
  expect(keys[0]).toBe(keys[1])
})

it('đã có đơn thì chuyển tới đơn đó', async () => {
  const view = open()
  await review(view)
  view.server.booking = bookingResponse({ bookingId: 'booking-9' })
  view.server.onCreate = () => problem(409, 'BOOKING_PENDING', { bookingId: 'booking-9' })
  await view.user.click(button('Xác nhận và thanh toán'))
  await at(view, '/bookings/booking-9')
})

it('mở link bước 2 khi ghế đã nằm trong đơn thì sang đơn đó', async () => {
  const server = twoSeats({ bookingId: 'booking-1' })
  server.booking = bookingResponse()
  await at(open(server), '/bookings/booking-1')
})

describe('hết giờ', () => {
  const backAtSeats = async (view: View) => {
    await at(view, TRIP)
    expect(view.router.state.location.search).toBe(SEARCH)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hết thời gian giữ chỗ. Bấm Tiếp tục để giữ lại các ghế này.',
    )
    expect(view.server.called('DELETE', '/holds/hold-1')).toHaveLength(1)
    const picked = (code: string) =>
      screen.getByRole('button', { name: new RegExp(`^Ghế ${code},`) })
    expect(picked('A01')).toHaveAttribute('aria-pressed', 'true')
    expect(picked('A02')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Tiếp tục')).toBeEnabled()
  }

  it('hết giờ thanh toán thì về bước 1 để giữ lại, thông tin đã nhập vẫn còn', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'performance', 'setInterval', 'clearInterval'] })
    const view = open(twoSeats({ paySecondsLeft: 10 }))
    await fill(view)
    await act(async () => void (await vi.advanceTimersByTimeAsync(12_000)))
    await backAtSeats(view)
    await view.user.click(button('Tiếp tục'))
    await screen.findByRole('timer')
    await view.user.click(button('Tiếp tục'))
    await formReady()
    expect(name('A02')).toHaveValue('Trần Thị Bình')
    expect(phone('A01')).toHaveValue('0901 234 567')
  })

  it('server báo lượt giữ đã hết thì cũng vậy', async () => {
    const view = open()
    await review(view)
    view.server.onCreate = () => problem(409, 'HOLD_EXPIRED')
    await view.user.click(button('Xác nhận và thanh toán'))
    await backAtSeats(view)
  })

  it('nhả ghế không được vì đã có đơn thì sang đơn đó', async () => {
    const server = twoSeats({ paySecondsLeft: 0 })
    server.booking = bookingResponse()
    server.onRelease = () => problem(409, 'BOOKING_PENDING', { bookingId: 'booking-1' })
    await at(open(server), '/bookings/booking-1')
  })
})

it('giữ lại ghế khác thì khoá đổi, khách ở ghế cũ không phải nhập lại', async () => {
  const view = open()
  const { user, server, router } = view
  await fill(view)
  server.hold = holdResponse(['A02', 'A03'], { holdId: 'hold-2' })
  await act(() => router.navigate(TRIP + SEARCH))
  await screen.findByRole('timer')
  await act(() => router.navigate(URL))
  await waitFor(() => expect(name('A03')).toBeInTheDocument())
  expect(name('A02')).toHaveValue('Trần Thị Bình')
  expect(name('A03')).toHaveValue('')
  await user.type(phone('A02'), '0912345678')
  await user.type(name('A03'), 'Lê Cường')
  await user.click(button('Xem lại đơn'))
  await user.click(await screen.findByRole('button', { name: 'Xác nhận và thanh toán' }))
  await at(view, '/bookings/booking-1')
  expect(server.called('POST', '/bookings')[0].body).toMatchObject({ holdId: 'hold-2' })
})

it('vào thẳng link khi không giữ ghế thì về bước 1', async () => {
  const view = open(bookingServer())
  await at(view, TRIP)
  expect(view.router.state.location.search).toBe(SEARCH)
})

it('chưa đăng nhập thì sang đăng nhập rồi quay lại đúng link', async () => {
  const { router } = renderRoute(URL, twoSeats())
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  expect(new URLSearchParams(router.state.location.search).get('redirectTo')).toBe(URL)
})

it('tài khoản không phải khách hàng thì báo', async () => {
  renderRoute(URL, { ...twoSeats(), signedInAs: 'provider' })
  expect(
    await screen.findByText('Hãy đăng nhập bằng tài khoản khách hàng để đặt vé.'),
  ).toBeInTheDocument()
})

it('hết phiên rồi đăng nhập lại vẫn còn thông tin đã nhập', async () => {
  const view = open()
  const { user, server } = view
  await fill(view)
  server.onCurrent = () => problem(401, 'UNAUTHORIZED')
  server.onRefresh = () => problem(401, 'INVALID_REFRESH_TOKEN')
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  await user.type(await screen.findByLabelText('Email'), 'a@mail.com')
  server.onCurrent = null
  await user.type(screen.getByLabelText('Mật khẩu'), 'Secret123')
  await user.click(button('Đăng nhập'))
  await formReady()
  expect(name('A02')).toHaveValue('Trần Thị Bình')
  expect(phone('A01')).toHaveValue('0901 234 567')
})

it('không tải được lượt giữ thì báo và thử lại được', async () => {
  const server = twoSeats()
  server.onCurrent = () => problem(400, 'BAD_REQUEST')
  const { user } = open(server)
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  server.onCurrent = null
  await user.click(retry)
  await formReady()
})

describe('trang chọn ghế khi có đơn chờ', () => {
  const pending = () => {
    const server = twoSeats({ bookingId: 'booking-1' })
    server.booking = bookingResponse()
    return server
  }

  it('chỉ cho thanh toán tiếp', async () => {
    const view = open(pending(), TRIP + SEARCH)
    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn có đơn đang chờ thanh toán.')
    expect(screen.getByRole('button', { name: /^Ghế A03,/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Bỏ ghế/ })).not.toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/^Thanh toán trong (09:00|08:5\d)/)
    await view.user.click(button('Thanh toán tiếp'))
    await at(view, '/bookings/booking-1')
  })

  it('trả tiền xong ở tab khác thì không báo ghế bị người khác giữ', async () => {
    const server = pending()
    open(server, TRIP + SEARCH)
    await screen.findByRole('button', { name: 'Thanh toán tiếp' })
    server.hold = null
    server.others = ['A01', 'A02']
    server.onCurrent = noContent
    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await waitFor(() => expect(screen.queryByRole('timer')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: /^Ghế A01,/ })).toBeDisabled())
    expect(screen.queryByText(/vừa có người giữ/)).not.toBeInTheDocument()
    expect(button('Tiếp tục')).toBeDisabled()
  })
})

it('chuyến không còn thì báo', async () => {
  const server = twoSeats()
  const { extra } = server
  renderRoute(URL, {
    signedInAs: 'customer',
    extra: (url, init) =>
      url.includes('/trips/1111') && !url.endsWith('/seats')
        ? problem(404, 'TRIP_NOT_FOUND')
        : extra(url, init),
  })
  expect(await screen.findByRole('heading', { name: 'Không tìm thấy chuyến' })).toBeInTheDocument()
})

it('chỉ có một điểm đón và một điểm trả thì vẫn hiện để khách biết', async () => {
  const server = twoSeats()
  server.trip = detail({ pickupPoints: detail().pickupPoints.slice(0, 1) })
  open(server)
  await formReady()
  expect(screen.getAllByRole('radio')).toHaveLength(2)
})
