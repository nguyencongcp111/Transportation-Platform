import { screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { json, page, STOP_A, STOP_B, trip } from '@/areas/customer/trips/testData'

const URL = `/search?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}&date=2026-12-17&passengers=2&originName=${encodeURIComponent(STOP_A.name)}&destinationName=${encodeURIComponent(STOP_B.name)}`

it('hiển thị kết quả từ tham số URL theo giờ Việt Nam', async () => {
  const { fetchMock } = renderRoute(URL, {
    extra: (url) => (url.includes('/trips/search') ? json(page([trip()])) : undefined),
  })
  expect(await screen.findByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  expect(screen.getByText('08:00')).toBeInTheDocument()
  expect(screen.getByText('10:30')).toBeInTheDocument()
  expect(screen.getByText('Còn 12 ghế')).toBeInTheDocument()
  expect(screen.getByText(/180\.000/)).toBeInTheDocument()
  const searchUrl = String(
    fetchMock.mock.calls.find(([u]) => String(u).includes('/trips/search'))?.[0],
  )
  expect(searchUrl).toContain(`originStopId=${STOP_A.stopId}`)
  expect(searchUrl).toContain('passengers=2')
})

it('không có chuyến → trạng thái rỗng', async () => {
  renderRoute(URL, { extra: (url) => (url.includes('/trips/search') ? json(page([])) : undefined) })
  expect(await screen.findByText('Không có chuyến phù hợp')).toBeInTheDocument()
  // keeps the previous search so the form is prefilled
  expect(screen.getByRole('link', { name: 'Đổi điều kiện tìm' }).getAttribute('href')).toContain(
    `origin=${STOP_A.stopId}`,
  )
})

it('chưa rõ số ghế trống', async () => {
  renderRoute(URL, {
    extra: (url) =>
      url.includes('/trips/search')
        ? json(page([trip({ availableSeats: null, availabilityKnown: false })]))
        : undefined,
  })
  expect(await screen.findByText('Chưa rõ số ghế trống')).toBeInTheDocument()
})

it('xem chi tiết mở trang chuyến', async () => {
  const { user, router } = renderRoute(URL, {
    extra: (url) => (url.includes('/trips/search') ? json(page([trip()])) : undefined),
  })
  await user.click(await screen.findByRole('link', { name: /Xem chi tiết/ }))
  // lazy route: the location is committed once the page module has loaded
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/trips/11111111-1111-1111-1111-111111111111'),
  )
})

it('lỗi tìm chuyến chỉ hiện trên trang, không bật thêm notification', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { notifications } = await import('@mantine/notifications')
  const show = vi.spyOn(notifications, 'show')
  renderRoute(URL, {
    extra: (url) => (url.includes('/trips/search') ? problem(422, 'VALIDATION_ERROR') : undefined),
  })
  expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  expect(show).not.toHaveBeenCalled()
})
