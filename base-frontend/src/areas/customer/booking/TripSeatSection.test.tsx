import { act, screen, within } from '@testing-library/react'
import { focusManager } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { afterEach, expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { detail, json, STOP_A, STOP_B } from '@/areas/customer/trips/testData'
import { seatMap, seatView, withStatus } from './testData'
import type { TripSeatMap } from './types'

const URL = `/trips/11111111-1111-1111-1111-111111111111?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}`

/** Answers the seat map with the given maps in turn (the last one repeats), and the trip detail. */
function backend(...maps: (TripSeatMap | Response)[]) {
  let calls = 0
  return {
    extra: (url: string) => {
      if (url.includes('/trips/1111') && url.endsWith('/seats')) {
        const next = maps[Math.min(calls++, maps.length - 1)]
        return next instanceof Response ? next : json(next)
      }
      return url.includes('/trips/1111') ? json(detail()) : undefined
    },
  }
}

const seatButton = (code: string) =>
  screen.getByRole('button', { name: new RegExp(`^Ghế ${code},`) })
const summary = () => within(screen.getByRole('region', { name: 'Ghế đã chọn và tổng tiền' }))

afterEach(() => {
  act(() => focusManager.setFocused(undefined))
})

it('hiện ghế trống, đang giữ, đã bán', async () => {
  renderRoute(URL, backend(withStatus(withStatus(seatMap(), 'HELD', 'A02'), 'SOLD', 'A03')))
  expect(await screen.findByRole('button', { name: /^Ghế A01, .*còn trống$/ })).toBeEnabled()
  expect(seatButton('A02')).toHaveAccessibleName(/đang có người giữ$/)
  expect(seatButton('A02')).toBeDisabled()
  expect(seatButton('A03')).toHaveAccessibleName(/đã bán$/)
  expect(seatButton('A03')).toBeDisabled()
  expect(seatButton('A01')).toHaveAccessibleName(/Giường nằm tầng dưới, 250\.000/)
})

it('chọn hai ghế khác hạng ở hai tầng thì thấy tổng tiền', async () => {
  const { user } = renderRoute(URL, backend(seatMap()))
  await user.click(await screen.findByRole('button', { name: /^Ghế A01,/ }))
  await user.click(screen.getByRole('tab', { name: /Tầng 2/ }))
  await user.click(seatButton('B01'))
  expect(seatButton('B01')).toHaveAttribute('aria-pressed', 'true')
  expect(summary().getByText('A01, B01')).toBeInTheDocument()
  expect(summary().getByText(/470\.000/)).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: /Tầng 1/ })).toHaveTextContent('1 ghế')
  expect(screen.getByRole('tab', { name: /Tầng 2/ })).toHaveTextContent('1 ghế')
})

it('bấm nhanh nhiều ghế liền nhau đều được chọn', async () => {
  renderRoute(URL, backend(seatMap()))
  await screen.findByRole('button', { name: /^Ghế A01,/ })
  act(() => {
    seatButton('A01').click()
    seatButton('A02').click()
    seatButton('A03').click()
  })
  expect(summary().getByText('A01, A02, A03')).toBeInTheDocument()
})

it('bấm lại để bỏ chọn', async () => {
  const { user } = renderRoute(URL, backend(seatMap()))
  await user.click(await screen.findByRole('button', { name: /^Ghế A01,/ }))
  await user.click(seatButton('A01'))
  expect(seatButton('A01')).toHaveAttribute('aria-pressed', 'false')
  expect(summary().getByText('Chưa chọn ghế')).toBeInTheDocument()
})

it('chặn ghế thứ sáu và báo ngay trên sơ đồ', async () => {
  const six = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06'].map((seatCode, i) =>
    seatView({ seatCode, rowNo: Math.floor(i / 2) + 1, colNo: (i % 2) + 1 }),
  )
  const { user } = renderRoute(URL, backend(seatMap({ seats: six })))
  for (const code of ['A01', 'A02', 'A03', 'A04', 'A05']) {
    await user.click(await screen.findByRole('button', { name: new RegExp(`^Ghế ${code},`) }))
  }
  await user.click(seatButton('A06'))
  expect(screen.getByRole('alert')).toHaveTextContent('Mỗi đơn tối đa 5 ghế.')
  expect(seatButton('A06')).toHaveAttribute('aria-pressed', 'false')
  expect(summary().getByText('A01, A02, A03, A04, A05')).toBeInTheDocument()
})

it('ghế đang chọn bị người khác giữ thì tự bỏ', async () => {
  const { user } = renderRoute(URL, backend(seatMap(), withStatus(seatMap(), 'HELD', 'A01')))
  await user.click(await screen.findByRole('button', { name: /^Ghế A01,/ }))
  expect(summary().getByText(/250\.000/)).toBeInTheDocument()
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Ghế A01 vừa có người giữ, vui lòng chọn ghế khác.',
  )
  expect(summary().getByText('Chưa chọn ghế')).toBeInTheDocument()
  expect(seatButton('A01')).toBeDisabled()
})

it('tải lại lỗi thì vẫn giữ sơ đồ và báo trên sơ đồ', async () => {
  const { user } = renderRoute(URL, backend(seatMap(), problem(400, 'BAD_REQUEST')))
  await user.click(await screen.findByRole('button', { name: /^Ghế A01,/ }))
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Không cập nhật được tình trạng ghế, đang thử lại…',
  )
  expect(seatButton('A01')).toHaveAttribute('aria-pressed', 'true')
  expect(summary().getByText('A01')).toBeInTheDocument()
  expect(screen.queryByText('Đã có lỗi xảy ra')).not.toBeInTheDocument()
})

it('sơ đồ rộng cuộn ngang trong khung, không đẩy cả trang', async () => {
  renderRoute(URL, backend(seatMap()))
  const deck1 = await screen.findByRole('group', { name: 'Sơ đồ ghế tầng 1' })
  expect(deck1).toContainElement(seatButton('A01'))
  expect(deck1).toHaveAttribute('tabindex', '0')
})

it('chuyến ngừng bán thì không chọn được', async () => {
  renderRoute(URL, backend(seatMap({ onSale: false, inventoryStatus: 'SALE_CLOSED' })))
  expect(await screen.findByRole('alert')).toHaveTextContent('Chuyến đã ngừng bán vé.')
  for (const code of ['A01', 'A02', 'A03', 'A04']) expect(seatButton(code)).toBeDisabled()
})

it('xe một tầng không có tab', async () => {
  renderRoute(URL, backend(seatMap({ seats: seatMap().seats.filter((s) => s.deck === 1) })))
  expect(await screen.findByRole('button', { name: /^Ghế A01,/ })).toBeInTheDocument()
  expect(screen.queryByRole('tab')).not.toBeInTheDocument()
})

it('mỗi trạng thái có dấu hiệu ngoài màu', async () => {
  const { user } = renderRoute(
    URL,
    backend(withStatus(withStatus(seatMap(), 'HELD', 'A02'), 'SOLD', 'A03')),
  )
  await user.click(await screen.findByRole('button', { name: /^Ghế A01,/ }))
  const iconOf = (code: string) =>
    seatButton(code).querySelector('[data-icon]')?.getAttribute('data-icon')
  expect(iconOf('A01')).toBe('check')
  expect(iconOf('A02')).toBe('clock')
  expect(iconOf('A03')).toBe('x')
  expect(iconOf('A04')).toBeUndefined()
  expect(['A01', 'A02', 'A03', 'A04'].map((code) => seatButton(code).dataset.state)).toEqual([
    'picked',
    'held',
    'sold',
    'free',
  ])
})

it('tầng một hạng ghi hạng và giá trên tab', async () => {
  renderRoute(URL, backend(seatMap()))
  expect(await screen.findByRole('tab', { name: /Tầng 1/ })).toHaveTextContent(
    /Giường nằm tầng dưới · 250\.000/,
  )
  expect(seatButton('A01')).toHaveTextContent(/^A01$/)
})

it('tầng nhiều hạng ghi giá dưới mã ghế', async () => {
  const seats = seatMap().seats.map((s) =>
    s.seatCode === 'A04' ? { ...s, seatClassName: 'Giường đôi', price: 400000 } : s,
  )
  renderRoute(URL, backend(seatMap({ seats })))
  expect(await screen.findByRole('tab', { name: /Tầng 1/ })).not.toHaveTextContent('250.000')
  expect(seatButton('A01')).toHaveTextContent(/A01\s*250\.000/)
  expect(seatButton('A04')).toHaveTextContent(/A04\s*400\.000/)
})

it('chuyến ngừng bán mới có chú thích Ngừng bán', async () => {
  const { unmount } = renderRoute(URL, backend(seatMap()))
  await screen.findByText('Trống')
  expect(screen.queryByText('Ngừng bán')).not.toBeInTheDocument()
  unmount()
  renderRoute(URL, backend(seatMap({ onSale: false, inventoryStatus: 'SALE_CLOSED' })))
  const legend = within(await screen.findByRole('list', { name: 'Chú thích' }))
  expect(legend.getByText('Ngừng bán')).toBeInTheDocument()
  expect(seatButton('A01')).toHaveAttribute('data-state', 'closed')
})

it('chuyến chưa có kho ghế', async () => {
  const show = vi.spyOn(notifications, 'show')
  renderRoute(URL, backend(problem(404, 'TRIP_INVENTORY_NOT_FOUND')))
  expect(await screen.findByText('Chuyến này chưa mở chọn ghế')).toBeInTheDocument()
  expect(show).not.toHaveBeenCalled()
})

it('chưa chọn ghế thì chưa tiếp tục được, bước 2 và 3 chưa tới', async () => {
  renderRoute(URL, backend(seatMap()))
  expect(await screen.findByRole('button', { name: 'Tiếp tục' })).toBeDisabled()
  const steps = within(screen.getByRole('list', { name: 'Các bước đặt vé' }))
  expect(steps.getByText('Chọn ghế').closest('li')).toHaveAttribute('aria-current', 'step')
  expect(steps.getByText('Thông tin').closest('li')).not.toHaveAttribute('aria-current')
  expect(steps.getByText('Thanh toán').closest('li')).not.toHaveAttribute('aria-current')
})
