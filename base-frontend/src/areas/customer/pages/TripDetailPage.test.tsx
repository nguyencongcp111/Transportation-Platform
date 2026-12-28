import { screen, within } from '@testing-library/react'
import { notifications } from '@mantine/notifications'
import { expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { detail, json, STOP_A, STOP_B } from '@/areas/customer/trips/testData'
import { seatMap } from '@/areas/customer/booking/testData'

const URL = `/trips/11111111-1111-1111-1111-111111111111?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}`

const backend = (url: string) =>
  url.endsWith('/seats')
    ? json(seatMap())
    : url.includes('/trips/1111')
      ? json(detail())
      : undefined

it('trang đặt vé tóm tắt chuyến và giá theo hạng ghế', async () => {
  renderRoute(URL, { extra: backend })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Bến xe Mỹ Đình → Bến xe Niệm Nghĩa' }),
  ).toBeInTheDocument()
  const info = within(screen.getByRole('region', { name: 'Thông tin chuyến' }))
  expect(info.getByText('Xe giường nằm 36 chỗ')).toBeInTheDocument()
  expect(info.getByText('08:00')).toBeInTheDocument()
  expect(info.getByText('10:30')).toBeInTheDocument()
  expect(info.getByText('Giường nằm tầng dưới')).toBeInTheDocument()
  expect(info.getByText(/250\.000/)).toBeInTheDocument()
  expect(info.getByText(/2 giờ 30 phút/)).toBeInTheDocument()
})

it('không tìm thấy chuyến, không bật thông báo lỗi trùng', async () => {
  const show = vi.spyOn(notifications, 'show')
  renderRoute(URL, {
    extra: (url) => (url.includes('/trips/1111') ? problem(404, 'TRIP_NOT_FOUND') : undefined),
  })
  expect(await screen.findByText('Không tìm thấy chuyến')).toBeInTheDocument()
  expect(show).not.toHaveBeenCalled()
})

it('bước 1 là chọn ghế', async () => {
  renderRoute(URL, { extra: backend })
  expect(await screen.findByRole('button', { name: /^Ghế A01,/ })).toBeInTheDocument()
  expect(screen.queryByText('Điểm đón')).not.toBeInTheDocument()
})
