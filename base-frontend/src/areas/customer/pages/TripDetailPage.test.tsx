import { screen } from '@testing-library/react'
import { notifications } from '@mantine/notifications'
import { expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { detail, json, STOP_A, STOP_B } from '@/areas/customer/trips/testData'

const URL = `/trips/11111111-1111-1111-1111-111111111111?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}`

it('hiển thị điểm đón, điểm trả và giá theo hạng ghế', async () => {
  renderRoute(URL, { extra: (url) => (url.includes('/trips/1111') ? json(detail()) : undefined) })
  expect(await screen.findByText('Xe giường nằm 36 chỗ')).toBeInTheDocument()
  expect(screen.getByText('Bến xe Giáp Bát')).toBeInTheDocument()
  expect(screen.getByText('08:30')).toBeInTheDocument()
  expect(screen.getByText('Giường nằm tầng dưới')).toBeInTheDocument()
  expect(screen.getByText(/250\.000/)).toBeInTheDocument()
  expect(screen.getByText('2 giờ 30 phút')).toBeInTheDocument()
})

it('không tìm thấy chuyến, không bật thông báo lỗi trùng', async () => {
  const show = vi.spyOn(notifications, 'show')
  renderRoute(URL, {
    extra: (url) => (url.includes('/trips/1111') ? problem(404, 'TRIP_NOT_FOUND') : undefined),
  })
  expect(await screen.findByText('Không tìm thấy chuyến')).toBeInTheDocument()
  expect(show).not.toHaveBeenCalled()
})

it('chưa mở chọn ghế trước Sprint 2', async () => {
  renderRoute(URL, { extra: (url) => (url.includes('/trips/1111') ? json(detail()) : undefined) })
  expect(await screen.findByRole('button', { name: 'Chọn ghế (sắp có)' })).toBeDisabled()
})
