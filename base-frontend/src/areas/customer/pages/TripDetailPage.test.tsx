import { act, screen, waitFor, within } from '@testing-library/react'
import { notifications } from '@mantine/notifications'
import { focusManager } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { asPhone } from '@/test/viewport'
import { detail, json, STOP_A, STOP_B } from '@/areas/customer/trips/testData'
import { seatMap } from '@/areas/customer/booking/testData'

const URL = `/trips/11111111-1111-1111-1111-111111111111?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}`

const backend = (url: string) =>
  url.endsWith('/seats')
    ? json(seatMap())
    : url.includes('/trips/1111')
      ? json(detail())
      : undefined

afterEach(() => {
  vi.restoreAllMocks()
  focusManager.setFocused(undefined)
})

const seatButton = (code: string) =>
  screen.findByRole('button', { name: new RegExp(`^Ghế ${code},`) })
const ticket = () => within(screen.getByRole('region', { name: 'Vé của bạn' }))
const bar = () => within(screen.getByRole('region', { name: 'Ghế đã chọn và tổng tiền' }))

it('trang đặt vé tóm tắt chuyến, giá theo hạng ghế nằm trên tab tầng', async () => {
  renderRoute(URL, { extra: backend })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Bến xe Mỹ Đình đến Bến xe Niệm Nghĩa' }),
  ).toBeInTheDocument()
  expect(await screen.findByRole('tab', { name: /Tầng 1/ })).toHaveTextContent(
    /Giường nằm tầng dưới · 250\.000/,
  )
  expect(ticket().getByText(/Xe giường nằm 36 chỗ/)).toBeInTheDocument()
  expect(ticket().getByText('08:00')).toBeInTheDocument()
  expect(ticket().getByText('10:30')).toBeInTheDocument()
  expect(ticket().getByText(/2 giờ 30 phút/)).toBeInTheDocument()
  expect(ticket().getByText('Chưa giữ chỗ')).toBeInTheDocument()
  expect(ticket().getByText('Chọn ghế trên sơ đồ, ghế sẽ hiện ở đây.')).toBeInTheDocument()
})

it('không tìm thấy chuyến, không bật thông báo lỗi trùng', async () => {
  const show = vi.spyOn(notifications, 'show')
  renderRoute(URL, {
    extra: (url) => (url.includes('/trips/1111') ? problem(404, 'TRIP_NOT_FOUND') : undefined),
  })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy chuyến' }),
  ).toBeInTheDocument()
  expect(show).not.toHaveBeenCalled()
})

it('bước 1 là chọn ghế', async () => {
  renderRoute(URL, { extra: backend })
  expect(await seatButton('A01')).toBeInTheDocument()
  expect(screen.queryByText('Điểm đón')).not.toBeInTheDocument()
})

it('số khách đã tìm hiện ở thanh đáy', async () => {
  const { user } = renderRoute(`${URL}&passengers=2`, { extra: backend })
  await user.click(await seatButton('A01'))
  expect(bar().getByText('1/2 ghế')).toBeInTheDocument()
})

it.each(['0', '9', 'abc', ''])('số khách %j trong link thì bỏ qua', async (passengers) => {
  const { user } = renderRoute(`${URL}&passengers=${passengers}`, { extra: backend })
  await user.click(await seatButton('A01'))
  expect(bar().getByText('1 ghế')).toBeInTheDocument()
})

it('vé liệt kê ghế kèm giá, tổng tiền chỉ ở thanh đáy', async () => {
  const { user } = renderRoute(URL, { extra: backend })
  await user.click(await seatButton('A01'))
  await user.click(screen.getByRole('tab', { name: /Tầng 2/ }))
  await user.click(await seatButton('B01'))
  const seats = ticket().getAllByRole('listitem')
  expect(seats[0]).toHaveTextContent(/^A01.*250\.000/)
  expect(seats[1]).toHaveTextContent(/^B01.*220\.000/)
  expect(ticket().queryByText(/470\.000/)).not.toBeInTheDocument()
  expect(bar().getByText(/470\.000/)).toBeInTheDocument()
})

it('chuyến chưa có kho ghế: vé ghi Chưa mở bán, không có thanh đáy', async () => {
  renderRoute(URL, {
    extra: (url) =>
      url.endsWith('/seats') ? problem(404, 'TRIP_INVENTORY_NOT_FOUND') : backend(url),
  })
  expect(await screen.findByText('Chưa mở bán')).toBeInTheDocument()
  expect(ticket().getByText('Chuyến này chưa bán vé trên nền tảng.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tìm chuyến khác' })).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Ghế đã chọn và tổng tiền' })).not.toBeInTheDocument()
})

it('sơ đồ lỗi thì vẫn thấy vé, và thử lại được', async () => {
  let broken = true
  const { user } = renderRoute(URL, {
    extra: (url) => (url.endsWith('/seats') && broken ? problem(400, 'BAD_REQUEST') : backend(url)),
  })
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  expect(ticket().getByText('08:00')).toBeInTheDocument()
  broken = false
  await user.click(retry)
  expect(await seatButton('A01')).toBeInTheDocument()
})

it('đang tải thì hiện khung xám của sơ đồ và vé', async () => {
  const open: Record<string, () => void> = {}
  const wait = (name: string) => new Promise<void>((resolve) => (open[name] = resolve))
  const trip = wait('trip')
  const seats = wait('seats')
  renderRoute(URL, {
    extra: async (url) => {
      if (url.endsWith('/seats')) await seats
      else if (url.includes('/trips/1111')) await trip
      return backend(url)
    },
  })
  expect(await screen.findByRole('status', { name: 'Đang tải chuyến' })).toBeInTheDocument()
  act(() => open.trip())
  expect(await screen.findByRole('status', { name: 'Đang tải sơ đồ ghế' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  act(() => open.seats())
  expect(await seatButton('A01')).toBeInTheDocument()
  expect(screen.queryByRole('status', { name: /Đang tải/ })).not.toBeInTheDocument()
})

it('tab trình duyệt ghi Chọn ghế', async () => {
  renderRoute(URL, { extra: backend })
  await seatButton('A01')
  await waitFor(() => expect(document.title).toBe('Chọn ghế · Transportation Platform'))
})

it('điện thoại: đầu trang rút gọn, vẫn đọc đủ đường về và bước', async () => {
  asPhone()
  renderRoute(URL, { extra: backend })
  await seatButton('A01')
  expect(
    screen.getByRole('heading', { level: 1, name: 'Mỹ Đình đến Niệm Nghĩa' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Kết quả tìm chuyến' })).toBeInTheDocument()
  expect(screen.getByText(/^Bước 1\/3/)).toHaveTextContent('Bước 1/3: Chọn ghế')
})

/** Comes back to the window after a minute: everything on screen is loaded again. */
function returnToWindow() {
  const later = Date.now() + 60_000
  vi.spyOn(Date, 'now').mockReturnValue(later)
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

it('tải lại chuyến ở nền bị lỗi thì vẫn giữ sơ đồ và ghế đã chọn', async () => {
  let failed = 0
  let broken = false
  const { user } = renderRoute(URL, {
    extra: (url) => {
      if (!broken || !url.includes('/trips/1111') || url.endsWith('/seats')) return backend(url)
      failed += 1
      return problem(422, 'VALIDATION_ERROR')
    },
  })
  await user.click(await seatButton('A01'))
  broken = true
  returnToWindow()
  await waitFor(() => expect(failed).toBeGreaterThan(0))
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
  expect(await seatButton('A01')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByText('Đã có lỗi xảy ra')).not.toBeInTheDocument()
})

it('chuyến không tải được thì vẫn có đường về kết quả', async () => {
  renderRoute(URL, {
    extra: (url) => (url.includes('/trips/1111') ? problem(422, 'VALIDATION_ERROR') : undefined),
  })
  expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Kết quả tìm chuyến' })).toBeInTheDocument()
})
