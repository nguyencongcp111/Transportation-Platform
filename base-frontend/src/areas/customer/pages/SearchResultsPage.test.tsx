import { screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { facetsOf, json, page, STOP_A, STOP_B, trip } from '@/areas/customer/trips/testData'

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

/** Answers every search with the same trips and remembers the search URLs. */
function searchBackend(trips = [trip()], facets = facetsOf(trips)) {
  const searches: URLSearchParams[] = []
  const extra = (url: string) => {
    if (!url.includes('/trips/search')) return undefined
    searches.push(new URLSearchParams(url.split('?')[1]))
    return json(page(trips, true, 0, facets))
  }
  return { searches, extra }
}

it('chọn nhà xe gọi lại API và ghi vào URL', async () => {
  const { searches, extra } = searchBackend()
  const { user, router } = renderRoute(URL, { extra })
  await user.click(await screen.findByLabelText('Nhà xe Demo Bắc Nam (1)'))
  await waitFor(() => expect(searches.at(-1)?.getAll('providerId')).toEqual(['p1']))
  const params = new URLSearchParams(router.state.location.search)
  expect(params.get('provider')).toBe('p1')
  expect(params.get('origin')).toBe(STOP_A.stopId)
})

it('mở lại từ URL thì áp dụng ngay bộ lọc', async () => {
  const { searches, extra } = searchBackend()
  renderRoute(`${URL}&category=LIMOUSINE&sort=PRICE_ASC`, { extra })
  expect(await screen.findByLabelText('Loại xe')).toHaveValue('LIMOUSINE')
  expect(searches[0].get('category')).toBe('LIMOUSINE')
  expect(searches[0].get('sort')).toBe('PRICE_ASC')
})

it('khung giờ và sắp xếp gửi đúng tham số', async () => {
  const { searches, extra } = searchBackend()
  const { user } = renderRoute(URL, { extra })
  await user.selectOptions(await screen.findByLabelText('Giờ đi'), 'morning')
  await user.selectOptions(screen.getByLabelText('Sắp xếp'), 'PRICE_ASC')
  await waitFor(() => expect(searches.at(-1)?.get('sort')).toBe('PRICE_ASC'))
  expect(searches.at(-1)?.get('departureFrom')).toBe('06:00')
  expect(searches.at(-1)?.get('departureTo')).toBe('12:00')
})

it('khoảng giá chỉ áp dụng khi rời ô, không gọi API theo từng phím', async () => {
  const { searches, extra } = searchBackend()
  const { user } = renderRoute(URL, { extra })
  await user.type(await screen.findByLabelText('Giá đến'), '300000')
  expect(searches).toHaveLength(1)
  // Leaving the field by ticking a provider must keep both changes.
  await user.click(screen.getByLabelText('Nhà xe Demo Bắc Nam (1)'))
  await waitFor(() => expect(searches.at(-1)?.get('providerId')).toBe('p1'))
  expect(searches.at(-1)?.get('priceMax')).toBe('300000')
})

it('giá từ lớn hơn giá đến thì báo lỗi và không gọi API', async () => {
  const { searches, extra } = searchBackend()
  const { user } = renderRoute(URL, { extra })
  await user.type(await screen.findByLabelText('Giá đến'), '100000')
  await user.clear(screen.getByLabelText('Giá từ'))
  await user.type(screen.getByLabelText('Giá từ'), '200000{Enter}')
  expect(await screen.findByText('Giá từ không được lớn hơn giá đến.')).toBeInTheDocument()
  expect(searches.some((s) => s.has('priceMin'))).toBe(false)
})

it('bộ lọc loại hết chuyến thì cho xoá bộ lọc', async () => {
  const { searches, extra } = searchBackend([], facetsOf([trip(), trip(), trip()]))
  const { user } = renderRoute(`${URL}&category=LIMOUSINE&sort=PRICE_ASC`, { extra })
  expect(await screen.findByText('Không có chuyến khớp bộ lọc')).toBeInTheDocument()
  await user.click(screen.getAllByRole('button', { name: 'Xoá bộ lọc' })[0])
  await waitFor(() => expect(searches.at(-1)?.has('category')).toBe(false))
  // Clearing the filters keeps the chosen order.
  expect(searches.at(-1)?.get('sort')).toBe('PRICE_ASC')
})
