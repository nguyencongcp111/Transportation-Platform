import { QRCode } from '@mantine/core'
import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { bookingServer } from '@/test/bookingServer'
import { renderRoute, renderWithProviders } from '@/test/render'
import {
  bookingResponse,
  paidBooking,
  paymentResponse,
} from '@/areas/customer/booking/order/testData'
import type { BookingResponse } from '@/areas/customer/booking/order/types'

const URL = '/bookings/booking-1/ticket'
const ticket = async (seat: string) =>
  within(await screen.findByRole('region', { name: `Ghế ${seat}` }))
const drawing = (qr: HTMLElement) => qr.querySelector('path')?.getAttribute('d')

function open(booking: BookingResponse) {
  const server = bookingServer({ booking })
  return { server, ...renderRoute(URL, { ...server, signedInAs: 'customer' }) }
}
/** Only the date is ours; the timers keep running. */
const at = (iso: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(iso) })

afterEach(() => vi.useRealTimers())

it('mỗi hành khách một vé, có mã QR và mã vé riêng', async () => {
  open(paidBooking())
  const first = await ticket('A01')
  expect(first.getByRole('img', { name: 'Mã QR của vé VE4K9TQ2XM7R' })).toBeInTheDocument()
  for (const text of [
    'VE4K9TQ2XM7R',
    'Nguyễn Văn An',
    'Giường nằm tầng dưới',
    '08:00',
    'Bến xe Mỹ Đình',
    '10:30',
    'Bến xe Niệm Nghĩa',
    'Thứ Năm, 17/12/2026',
    'XK7M2Q9P',
  ]) {
    expect(first.getByText(text)).toBeInTheDocument()
  }
  expect(await first.findByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  expect(first.getByText('Xe giường nằm 36 chỗ')).toBeInTheDocument()
  const second = await ticket('A02')
  expect(second.getByRole('img', { name: 'Mã QR của vé VEH8P3WN6YJ5' })).toBeInTheDocument()
  expect(second.getByText('Trần Thị Bình')).toBeInTheDocument()
  expect(screen.getAllByRole('img', { name: /^Mã QR/ })).toHaveLength(2)
  // Shown to the driver and printed: no phone number.
  expect(screen.queryByText(/0901/)).not.toBeInTheDocument()
  expect(document.title).toMatch(/^Vé điện tử XK7M2Q9P/)
  expect(
    within(screen.getByRole('main')).getByRole('link', { name: 'Vé của tôi' }),
  ).toHaveAttribute('href', '/bookings')
})

it('mã QR chỉ chứa mã vé', async () => {
  open(paidBooking())
  const shown = drawing((await ticket('A01')).getByRole('img', { name: /^Mã QR/ }))
  expect(shown).toBeTruthy()
  renderWithProviders(
    <QRCode value="VE4K9TQ2XM7R" margin={4} errorCorrectionLevel="M" data-testid="only-the-code" />,
  )
  expect(shown).toBe(drawing(screen.getByTestId('only-the-code')))
})

it('nút in mở hộp thoại in', async () => {
  const print = vi.fn()
  vi.stubGlobal('print', print)
  const { user } = open(paidBooking())
  await user.click(await screen.findByRole('button', { name: 'In hoặc lưu PDF' }))
  expect(print).toHaveBeenCalledTimes(1)
})

it('đang trên đường vẫn dùng được vé', async () => {
  at('2026-12-17T02:00:00Z')
  open(paidBooking())
  expect((await ticket('A01')).getByRole('img', { name: /^Mã QR/ })).toBeInTheDocument()
  expect(screen.queryByText('Đã đi')).not.toBeInTheDocument()
})

it('đi xong thì vé ghi Đã đi', async () => {
  at('2026-12-17T03:30:00Z')
  open(paidBooking())
  expect((await ticket('A01')).getByText('Đã đi')).toBeInTheDocument()
  expect((await ticket('A02')).getByText('Đã đi')).toBeInTheDocument()
})

it.each(['PENDING_PAYMENT', 'EXPIRED', 'CANCELLED'] as const)(
  'đơn chưa có vé thì về trang của đơn (%s)',
  async (status) => {
    const { router } = open(bookingResponse({ status, payment: paymentResponse() }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/bookings/booking-1'))
    expect(router.state.historyAction).toBe('REPLACE')
  },
)

it('vừa trả tiền ở nơi khác thì mở được vé ngay, không quay về trang quét mã', async () => {
  const server = bookingServer({ booking: bookingResponse({ payment: paymentResponse() }) })
  const { router } = renderRoute('/bookings/booking-1', { ...server, signedInAs: 'customer' })
  await screen.findByRole('heading', { name: 'Quét mã để thanh toán' })
  server.booking = paidBooking()
  await act(() => router.navigate(URL))
  await ticket('A01')
  expect(router.state.location.pathname).toBe(URL)
})

it('không có thông tin nhà xe thì vé vẫn đủ dùng', async () => {
  const server = bookingServer({ booking: paidBooking() })
  const { fetchMock } = renderRoute(URL, {
    signedInAs: 'customer',
    extra: (url, init) =>
      url.includes('/trips/1111') ? problem(404, 'TRIP_NOT_FOUND') : server.extra(url, init),
  })
  const first = await ticket('A01')
  await waitFor(() =>
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/trips/1111'))).toBe(true),
  )
  expect(first.getByRole('img', { name: /^Mã QR/ })).toBeInTheDocument()
  expect(first.getByText('08:00')).toBeInTheDocument()
  expect(first.queryByText('Nhà xe')).not.toBeInTheDocument()
  expect(first.queryByText('Loại xe')).not.toBeInTheDocument()
})

it('đơn của người khác thì báo không tìm thấy', async () => {
  renderRoute(URL, { ...bookingServer(), signedInAs: 'customer' })
  await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy vé' })
  expect(screen.queryByRole('img', { name: /^Mã QR/ })).not.toBeInTheDocument()
})

it('không tải được vé thì báo và thử lại được', async () => {
  const server = bookingServer({ booking: paidBooking() })
  server.onBooking = () => problem(400, 'BAD_REQUEST')
  const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  server.onBooking = null
  await user.click(retry)
  await ticket('A01')
})

it('chưa đăng nhập thì đăng nhập rồi quay lại vé', async () => {
  const { router } = renderRoute(URL, bookingServer())
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  expect(router.state.location.search).toBe('?redirectTo=%2Fbookings%2Fbooking-1%2Fticket')
})
