import { act, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { authResponse, fakeUser, problem } from '@/test/authServer'
import { bookingServer } from '@/test/bookingServer'
import { renderRoute } from '@/test/render'
import { json } from '@/areas/customer/trips/testData'
import { bookingSummary, summaryPage } from '@/areas/customer/booking/order/testData'
import type { BookingSummary } from '@/areas/customer/booking/order/types'

type Server = ReturnType<typeof bookingServer>

const main = () => within(screen.getByRole('main'))
const tab = (name: string) => screen.findByRole('tab', { name })
/** The bookings on screen; each one is a link as a whole. */
const rows = async () => {
  const list = await screen.findByRole('list', { name: 'Danh sách đơn' })
  return within(list).getAllByRole('link')
}
const groups = (server: Server) =>
  server
    .called('GET', '/bookings?')
    .map(({ url }) => new globalThis.URL(url, 'http://x').searchParams.get('group'))

function open(list: Server['list'], path = '/bookings') {
  const server = bookingServer()
  server.list = list
  return { server, ...renderRoute(path, { ...server, signedInAs: 'customer' }) }
}

it('hiện đơn sắp đi với tuyến, giờ đón, ghế, trạng thái và tổng tiền', async () => {
  const { server } = open({
    UPCOMING: [bookingSummary(), bookingSummary({ bookingId: 'b2', seatCodes: ['B07'] })],
  })
  const [first, second] = await rows()
  expect(screen.getByRole('heading', { level: 1, name: 'Vé của tôi' })).toBeInTheDocument()
  expect(document.title).toMatch(/^Vé của tôi/)
  expect(await tab('Sắp đi')).toHaveAttribute('aria-selected', 'true')
  expect(groups(server)).toEqual(['UPCOMING'])
  for (const text of [
    '08:00',
    '10:30',
    'Bến xe Mỹ Đình',
    'Bến xe Niệm Nghĩa',
    'Thứ Năm, 17/12/2026',
    '2 ghế: A01, A02',
    'Đơn XK7M2Q9P',
    'Đã thanh toán',
    'Xem vé',
  ]) {
    expect(within(first).getByText(text)).toBeInTheDocument()
  }
  expect(within(first).getByText(/^500\.000.₫$/)).toBeInTheDocument()
  expect(within(second).getByText('Ghế B07')).toBeInTheDocument()
})

it('đơn chờ thanh toán dẫn tới trang thanh toán, đơn đã trả dẫn tới vé', async () => {
  open({
    UPCOMING: [
      bookingSummary({ bookingId: 'b1', status: 'PENDING_PAYMENT' }),
      bookingSummary({ bookingId: 'b2' }),
    ],
  })
  const [waiting, paid] = await rows()
  expect(waiting).toHaveAttribute('href', '/bookings/b1')
  expect(within(waiting).getByText('Chờ thanh toán')).toBeInTheDocument()
  expect(within(waiting).getByText('Thanh toán tiếp')).toBeInTheDocument()
  expect(paid).toHaveAttribute('href', '/bookings/b2/ticket')
})

it('đổi tab thì đổi địa chỉ và tải nhóm đó', async () => {
  const { server, router, user } = open({
    UPCOMING: [bookingSummary()],
    PAST: [bookingSummary({ bookingId: 'b3' })],
    ENDED: [bookingSummary({ bookingId: 'b4', status: 'EXPIRED' })],
  })
  await rows()
  await user.click(await tab('Đã huỷ'))
  expect(router.state.location.search).toBe('?tab=ended')
  await waitFor(() => expect(groups(server)).toContain('ENDED'))
  const [ended] = await rows()
  expect(ended).toHaveAttribute('href', '/bookings/b4')
  expect(within(ended).getByText('Hết hạn')).toBeInTheDocument()
  expect(within(ended).getByText('Xem đơn')).toBeInTheDocument()
  await user.click(await tab('Đã đi'))
  expect(router.state.location.search).toBe('?tab=past')
  const [past] = await rows()
  expect(past).toHaveAttribute('href', '/bookings/b3/ticket')
  expect(within(past).getByText('Đã đi')).toBeInTheDocument()
  await act(() => router.navigate(-2))
  expect(await tab('Sắp đi')).toHaveAttribute('aria-selected', 'true')
  expect(router.state.location.search).toBe('')
})

it('tab lạ trên địa chỉ thì mở Sắp đi', async () => {
  const { server } = open({ UPCOMING: [bookingSummary()] }, '/bookings?tab=toString')
  await rows()
  expect(await tab('Sắp đi')).toHaveAttribute('aria-selected', 'true')
  expect(groups(server)).toEqual(['UPCOMING'])
})

it('nói rõ tiền đang hoàn hay đã hoàn', async () => {
  const refunded = (
    bookingId: string,
    status: NonNullable<BookingSummary['refund']>['status'],
  ): BookingSummary =>
    bookingSummary({
      bookingId,
      status: 'EXPIRED',
      refund: { status, reason: 'LATE_PAYMENT', amount: 550000 },
    })
  open(
    {
      ENDED: [
        refunded('b1', 'PENDING'),
        refunded('b2', 'SUCCEEDED'),
        refunded('b3', 'MANUAL_REVIEW'),
        bookingSummary({ bookingId: 'b4', status: 'CANCELLED' }),
      ],
    },
    '/bookings?tab=ended',
  )
  const [pending, succeeded, review, none] = await rows()
  expect(within(pending).getByText(/^Đang hoàn 550\.000.₫$/)).toBeInTheDocument()
  expect(within(succeeded).getByText(/^Đã hoàn 550\.000.₫$/)).toBeInTheDocument()
  expect(within(review).getByText(/^Đang hoàn 550\.000.₫$/)).toBeInTheDocument()
  expect(within(none).getByText('Đã huỷ')).toBeInTheDocument()
  expect(within(none).queryByText(/hoàn/)).not.toBeInTheDocument()
})

it('Xem thêm nối trang sau, lỗi trang sau vẫn giữ danh sách', async () => {
  const server = bookingServer()
  let broken = true
  server.onList = (query) => {
    if (query.get('page') === '0') {
      return json(summaryPage([bookingSummary()], { last: false, totalPages: 2 }))
    }
    if (broken) return problem(400, 'BAD_REQUEST')
    return json(summaryPage([bookingSummary({ bookingId: 'b2' })], { page: 1, first: false }))
  }
  const { user } = renderRoute('/bookings', { ...server, signedInAs: 'customer' })
  expect(await rows()).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Xem thêm' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Chưa tải được thêm đơn, vui lòng bấm lại.',
  )
  expect(await rows()).toHaveLength(1)
  broken = false
  await user.click(screen.getByRole('button', { name: 'Xem thêm' }))
  await waitFor(async () => expect(await rows()).toHaveLength(2))
  expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('chưa có đơn thì mời tìm chuyến', async () => {
  const { user } = open({})
  expect(
    await screen.findByRole('heading', { name: 'Chưa có chuyến nào sắp đi' }),
  ).toBeInTheDocument()
  expect(main().getByRole('link', { name: 'Tìm chuyến' })).toHaveAttribute('href', '/')
  await user.click(await tab('Đã đi'))
  expect(await screen.findByText('Bạn chưa có chuyến nào đã đi.')).toBeInTheDocument()
  await user.click(await tab('Đã huỷ'))
  expect(await screen.findByText('Bạn chưa có đơn nào đã huỷ hoặc hết hạn.')).toBeInTheDocument()
})

it('tải lỗi thì cho thử lại', async () => {
  const server = bookingServer()
  server.list = { UPCOMING: [bookingSummary()] }
  server.onList = () => problem(400, 'BAD_REQUEST')
  const { user } = renderRoute('/bookings', { ...server, signedInAs: 'customer' })
  await screen.findByRole('heading', { name: 'Chưa tải được danh sách đơn' })
  server.onList = null
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await rows()).toHaveLength(1)
})

it('chưa đăng nhập thì sang đăng nhập rồi quay lại đúng tab', async () => {
  const { router } = renderRoute('/bookings?tab=ended', bookingServer())
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  expect(router.state.location.search).toBe('?redirectTo=%2Fbookings%3Ftab%3Dended')
})

it('đổi tài khoản thì không còn đơn của người trước', async () => {
  const server = bookingServer()
  server.list = { UPCOMING: [bookingSummary({ bookingCode: 'CUANGUOITRUOC' })] }
  let release = () => {}
  const { router, user } = renderRoute('/bookings', {
    signedInAs: 'customer',
    extra: (url, init) =>
      url.endsWith('/auth/login')
        ? json(authResponse(fakeUser(['customer'], { id: 'someone-else' })))
        : server.extra(url, init),
  })
  await rows()
  await user.click(screen.getAllByRole('button', { name: 'Tài khoản' })[0])
  await user.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  // The next person's list is still on its way: nothing of the last one may fill in.
  server.onList = async () => {
    await new Promise<void>((done) => (release = done))
    return json(summaryPage([]))
  }
  await act(() => router.navigate('/login?redirectTo=%2Fbookings'))
  await user.type(await screen.findByLabelText(/^Email/), 'binh@mail.com')
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'mat-khau-1')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  await screen.findByRole('status', { name: 'Đang tải đơn' })
  expect(screen.queryByText(/CUANGUOITRUOC/)).not.toBeInTheDocument()
  release()
  await screen.findByRole('heading', { name: 'Chưa có chuyến nào sắp đi' })
})
