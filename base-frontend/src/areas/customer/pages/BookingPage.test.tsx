import { act, screen, waitFor, within } from '@testing-library/react'
import { focusManager } from '@tanstack/react-query'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { bookingServer } from '@/test/bookingServer'
import { renderRoute } from '@/test/render'
import { json, STOP_A, STOP_B } from '@/areas/customer/trips/testData'
import {
  bookingItem,
  bookingResponse,
  paymentResponse,
} from '@/areas/customer/booking/order/testData'
import type { BookingResponse } from '@/areas/customer/booking/order/types'

const URL = '/bookings/booking-1'
const button = (name: string) => screen.getByRole('button', { name })
const heading = (name: string) => screen.findByRole('heading', { level: 2, name })
const qr = () => screen.queryByRole('img', { name: /Mã QR/ })
const ticket = () => within(screen.getByRole('region', { name: 'Đơn XK7M2Q9P' }))
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const comeBackToTheTab = () =>
  act(async () => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })

function open(booking: BookingResponse) {
  const server = bookingServer({ booking })
  // The gateway takes the payment and the booking shows it.
  server.onPay = () => {
    const payment = paymentResponse({
      paymentId: `payment-${server.called('POST', '/payments').length}`,
    })
    server.booking = { ...server.booking!, payment }
    return json(payment, 201)
  }
  return { server, ...renderRoute(URL, { ...server, signedInAs: 'customer' }) }
}
const waiting = (overrides: Partial<BookingResponse> = {}) =>
  bookingResponse({ payment: paymentResponse(), ...overrides })
const paid = () =>
  waiting({
    status: 'CONFIRMED',
    confirmedAt: '2026-12-16T03:02:00Z',
    payment: paymentResponse({ status: 'SUCCEEDED' }),
    items: [
      bookingItem('A01', { ticketCode: 'VE4K9TQ2XM7R' }),
      bookingItem('A02', { passengerName: 'Trần Thị Bình', ticketCode: 'VEH8P3WN6YJ5' }),
    ],
  })

beforeAll(async () => void (await import('./BookingPage')), 30_000)

afterEach(() => {
  act(() => focusManager.setFocused(undefined))
  vi.useRealTimers()
})

it('tự lấy mã QR khi vào trang lần đầu', async () => {
  const { server } = open(bookingResponse())
  await heading('Quét mã để thanh toán')
  await waitFor(() => expect(qr()).toBeInTheDocument())
  expect(server.called('POST', '/payments')).toHaveLength(1)
  expect(server.called('POST', '/payments')[0].body).toEqual({ method: 'QR' })
  expect(screen.getAllByText(/500\.000/).length).toBeGreaterThan(0)
  expect(screen.getByText('Dat ve XK7M2Q9P')).toBeInTheDocument()
  expect(screen.getByRole('timer')).toHaveTextContent(/^Còn lại (09:00|08:5\d)/)
  expect(screen.getByRole('timer').closest('[aria-live]')).toBeNull()
  expect(ticket().getByText('Chờ thanh toán')).toBeInTheDocument()
  expect(ticket().getByText('Nguyễn Văn An · 0901 234 567')).toBeInTheDocument()
  expect(ticket().getByText(/Nhà xe Demo Bắc Nam/)).toBeInTheDocument()
})

it('tải lại trang thì dùng lượt đang chờ', async () => {
  const { server } = open(waiting())
  await waitFor(() => expect(qr()).toBeInTheDocument())
  expect(server.called('POST', '/payments')).toEqual([])
})

it('lượt chưa tới được cổng thì gửi lại khi khách bấm', async () => {
  const { server, user } = open(
    waiting({ payment: paymentResponse({ qrPayload: null, gatewayTransactionRef: null }) }),
  )
  await heading('Chưa kết nối được cổng thanh toán.')
  expect(server.called('POST', '/payments')).toEqual([])
  await user.click(button('Thử lại'))
  await waitFor(() => expect(qr()).toBeInTheDocument())
})

it('nút mở ngân hàng trỏ tới trang mô phỏng', async () => {
  open(waiting())
  const link = await screen.findByRole('link', { name: /^Mở ngân hàng mô phỏng/ })
  expect(link).toHaveAttribute('href', '/bank-simulator/SIM-1')
  expect(link).toHaveAttribute('target', '_blank')
  expect(screen.getByText('Mô phỏng, không trừ tiền thật.')).toBeInTheDocument()
})

it('tự chuyển sang thành công rồi ngừng hỏi', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setInterval', 'clearInterval'] })
  const { server } = open(waiting())
  await waitFor(() => expect(qr()).toBeInTheDocument())
  server.booking = paid()
  await pass(2_100)
  await heading('Đặt vé thành công')
  expect(screen.getByRole('status')).toHaveTextContent('Đặt vé thành công')
  expect(document.title).toMatch(/^Đặt vé thành công/)
  expect(qr()).not.toBeInTheDocument()
  expect(ticket().getByText('Đã thanh toán')).toBeInTheDocument()
  expect(ticket().getByText('VE4K9TQ2XM7R')).toBeInTheDocument()
  expect(ticket().getByText('VEH8P3WN6YJ5')).toBeInTheDocument()
  expect(screen.getByText('XK7M2Q9P')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/')
  const asked = server.called('GET', '/bookings').length
  await pass(10_000)
  expect(server.called('GET', '/bookings')).toHaveLength(asked)
})

it('thất bại thì cho thử lại, không tự gửi', async () => {
  const { server, user } = open(waiting({ payment: paymentResponse({ status: 'FAILED' }) }))
  await heading('Thanh toán chưa thành công.')
  expect(screen.getByText(/^Ghế của bạn vẫn được giữ\./)).toBeInTheDocument()
  expect(qr()).not.toBeInTheDocument()
  expect(screen.getByRole('timer')).toBeInTheDocument()
  expect(server.called('POST', '/payments')).toEqual([])
  await user.click(button('Thử lại'))
  await waitFor(() => expect(qr()).toBeInTheDocument())
  expect(server.called('POST', '/payments')).toHaveLength(1)
})

it('lượt thanh toán hết hạn khi đơn còn giờ thì cho thử lại', async () => {
  open(waiting({ payment: paymentResponse({ status: 'EXPIRED' }) }))
  await heading('Thanh toán chưa thành công.')
  expect(button('Thử lại')).toBeEnabled()
})

it('cổng chưa chạy thì báo và cho thử lại', async () => {
  const server = bookingServer({ booking: bookingResponse() })
  server.onPay = () => problem(503, 'PAYMENT_GATEWAY_UNAVAILABLE')
  const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
  await heading('Chưa kết nối được cổng thanh toán.')
  expect(ticket().getByText('A01')).toBeInTheDocument()
  expect(server.called('POST', '/payments')).toHaveLength(1)
  server.onPay = () => {
    server.booking = waiting()
    return json(paymentResponse(), 201)
  }
  await user.click(button('Thử lại'))
  await waitFor(() => expect(qr()).toBeInTheDocument())
})

it('hết giờ trả tiền thì ẩn mã QR', async () => {
  const { server } = open(
    waiting({ paySecondsLeft: 0, payment: paymentResponse({ paySecondsLeft: 0 }) }),
  )
  await heading('Đã hết giờ thanh toán.')
  expect(qr()).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Mở ngân hàng/ })).not.toBeInTheDocument()
  expect(server.called('POST', '/payments')).toEqual([])
})

it('hết giờ trước khi kịp mở thanh toán thì không gửi', async () => {
  const { server } = open(bookingResponse({ paySecondsLeft: 0 }))
  await heading('Đã hết giờ thanh toán.')
  expect(server.called('POST', '/payments')).toEqual([])
})

it('đơn hết hạn thì cho chọn lại ghế', async () => {
  open(waiting({ status: 'EXPIRED', payment: paymentResponse({ status: 'EXPIRED' }) }))
  await heading('Đơn đã hết hạn')
  expect(screen.getByRole('link', { name: 'Chọn lại ghế' })).toHaveAttribute(
    'href',
    `/trips/11111111-1111-1111-1111-111111111111?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}`,
  )
  expect(ticket().getByText('Hết hạn')).toBeInTheDocument()
  expect(ticket().getByText('Chưa thanh toán')).toBeInTheDocument()
})

it.each(['PENDING', 'MANUAL_REVIEW'] as const)(
  'tiền về muộn thì báo đang hoàn (%s)',
  async (status) => {
    open(
      waiting({
        status: 'EXPIRED',
        payment: paymentResponse({ status: 'SUCCEEDED' }),
        refund: { status, reason: 'LATE_PAYMENT', amount: 550000 },
      }),
    )
    expect(
      await screen.findByText(/^Đơn không còn hiệu lực\. 550\.000.₫ đang được hoàn 100%\.$/),
    ).toBeInTheDocument()
    expect(ticket().getByText('Đang hoàn')).toBeInTheDocument()
  },
)

it('trả hai lần cho đơn đã thành công thì cũng báo hoàn phần thừa', async () => {
  open({ ...paid(), refund: { status: 'PENDING', reason: 'DUPLICATE_PAYMENT', amount: 500000 } })
  await heading('Đặt vé thành công')
  expect(screen.getByText(/^Bạn đã trả thừa\. 500\.000.₫ đang được hoàn\.$/)).toBeInTheDocument()
})

it('đơn của người khác hoặc không có thì báo không tìm thấy', async () => {
  renderRoute(URL, { ...bookingServer(), signedInAs: 'customer' })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy đơn' }),
  ).toBeInTheDocument()
})

it('mất mạng giữa chừng thì giữ nguyên trang', async () => {
  const { server } = open(waiting())
  await waitFor(() => expect(qr()).toBeInTheDocument())
  server.onBooking = () => {
    throw new TypeError('Failed to fetch')
  }
  const asked = server.called('GET', '/bookings').length
  await comeBackToTheTab()
  await waitFor(() => expect(server.called('GET', '/bookings').length).toBeGreaterThan(asked))
  expect(qr()).toBeInTheDocument()
  expect(screen.getByRole('timer')).toBeInTheDocument()
})

it('không tải được đơn thì báo và thử lại được', async () => {
  const server = bookingServer({ booking: waiting() })
  server.onBooking = () => problem(400, 'BAD_REQUEST')
  const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  server.onBooking = null
  await user.click(retry)
  await waitFor(() => expect(qr()).toBeInTheDocument())
})

it('không tải được chuyến thì trang vẫn chạy', async () => {
  const server = bookingServer({ booking: waiting() })
  renderRoute(URL, {
    signedInAs: 'customer',
    extra: (url, init) =>
      url.includes('/trips/1111') ? problem(404, 'TRIP_NOT_FOUND') : server.extra(url, init),
  })
  await waitFor(() => expect(qr()).toBeInTheDocument())
  expect(ticket().getByText('08:00')).toBeInTheDocument()
  expect(ticket().queryByText(/Nhà xe/)).not.toBeInTheDocument()
})

it('đơn đã xong thì nút quay lại về Vé của tôi', async () => {
  const ended = waiting({ status: 'EXPIRED', payment: paymentResponse({ status: 'EXPIRED' }) })
  for (const booking of [paid(), ended]) {
    const { unmount } = open(booking)
    const main = within(await screen.findByRole('main'))
    const back = await main.findByRole('link', { name: 'Vé của tôi' })
    expect(back).toHaveAttribute('href', '/bookings')
    unmount()
  }
  open(waiting())
  await waitFor(() => expect(qr()).toBeInTheDocument())
  const back = within(screen.getByRole('main')).getByRole('link', { name: 'Trang chủ' })
  expect(back).toHaveAttribute('href', '/')
})
