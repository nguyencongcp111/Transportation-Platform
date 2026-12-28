import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authResponse, fakeUser, problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { asPhone } from '@/test/viewport'
import { seatMap } from '@/areas/customer/booking/testData'
import {
  detail,
  facetsOf,
  json,
  page,
  PROVIDER_ID,
  STOP_A,
  STOP_B,
  trip,
} from '@/areas/customer/trips/testData'

const URL = `/search?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}&date=2026-12-17&passengers=2&originName=${encodeURIComponent(STOP_A.name)}&destinationName=${encodeURIComponent(STOP_B.name)}`

it('hiển thị kết quả từ tham số URL theo giờ Việt Nam', async () => {
  const { fetchMock } = renderRoute(URL, {
    extra: (url) => (url.includes('/trips/search') ? json(page([trip()])) : undefined),
  })
  expect(await screen.findByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  expect(screen.getByText('08:00')).toBeInTheDocument()
  expect(screen.getByText('10:30')).toBeInTheDocument()
  expect(screen.getByText('Còn 12 ghế')).toBeInTheDocument()
  expect(screen.getByText(/^từ 180\.000/)).toBeInTheDocument()
  const searchUrl = String(
    fetchMock.mock.calls.find(([u]) => String(u).includes('/trips/search'))?.[0],
  )
  expect(searchUrl).toContain(`originStopId=${STOP_A.stopId}`)
  expect(searchUrl).toContain('passengers=2')
})

it.each([
  ['đã đăng nhập', () => json(authResponse(fakeUser()))],
  ['chưa đăng nhập', () => problem(401, 'INVALID_REFRESH_TOKEN')],
])('khôi phục phiên không làm mất lượt tìm đang chạy: %s', async (_, refreshResponse) => {
  let answerRefresh: (response: Response) => void = () => {}
  let answerSearch: (response: Response) => void = () => {}
  renderRoute(URL, {
    extra: (url) => {
      if (url.endsWith('/auth/refresh')) return new Promise((resolve) => (answerRefresh = resolve))
      if (url.includes('/trips/search')) return new Promise((resolve) => (answerSearch = resolve))
      return undefined
    },
  })
  await screen.findByLabelText('Đang tìm chuyến')
  await act(async () => answerRefresh(refreshResponse()))
  await act(async () => answerSearch(json(page([trip()]))))
  expect(await screen.findByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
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

it('đặt vé mở trang đặt vé của chuyến', async () => {
  const { user, router } = renderRoute(URL, {
    extra: (url) => (url.includes('/trips/search') ? json(page([trip()])) : undefined),
  })
  const link = await screen.findByRole('link', { name: /Đặt vé/ })
  expect(link).toHaveAttribute(
    'href',
    `/trips/11111111-1111-1111-1111-111111111111?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}&passengers=2`,
  )
  expect(screen.queryByRole('link', { name: /Xem chi tiết/ })).not.toBeInTheDocument()
  await user.click(link)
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

type User = ReturnType<typeof renderRoute>['user']

/** Opens a filter pill by the start of its name. */
async function openPill(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }))
}

/** Opens a filter pill and chooses one of its options. */
async function choose(user: User, pill: string, option: string) {
  await openPill(user, pill)
  await user.click(screen.getByRole('button', { name: option }))
}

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
  await openPill(user, 'Nhà xe')
  await user.click(screen.getByRole('checkbox', { name: 'Nhà xe Demo Bắc Nam (1)' }))
  await waitFor(() => expect(searches.at(-1)?.getAll('providerId')).toEqual([PROVIDER_ID]))
  const params = new URLSearchParams(router.state.location.search)
  expect(params.get('provider')).toBe(PROVIDER_ID)
  expect(params.get('origin')).toBe(STOP_A.stopId)
})

it('mở lại từ URL thì áp dụng ngay bộ lọc', async () => {
  const { searches, extra } = searchBackend()
  renderRoute(`${URL}&category=LIMOUSINE&sort=PRICE_ASC`, { extra })
  expect(await screen.findByRole('button', { name: 'Loại xe: Limousine' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sắp xếp: Giá thấp nhất' })).toBeInTheDocument()
  expect(searches[0].get('category')).toBe('LIMOUSINE')
  expect(searches[0].get('sort')).toBe('PRICE_ASC')
})

it('khung giờ và sắp xếp gửi đúng tham số', async () => {
  const { searches, extra } = searchBackend()
  const { user } = renderRoute(URL, { extra })
  await choose(user, 'Giờ đi', 'Buổi sáng (06:00–12:00)')
  await choose(user, 'Sắp xếp', 'Giá thấp nhất')
  await waitFor(() => expect(searches.at(-1)?.get('sort')).toBe('PRICE_ASC'))
  expect(searches.at(-1)?.get('departureFrom')).toBe('06:00')
  expect(searches.at(-1)?.get('departureTo')).toBe('12:00')
})

it('khoảng giá chỉ áp dụng khi rời ô, không gọi API theo từng phím', async () => {
  const { searches, extra } = searchBackend()
  const { user } = renderRoute(URL, { extra })
  await openPill(user, 'Giá')
  await user.type(screen.getByRole('textbox', { name: 'Giá đến' }), '300000')
  expect(searches).toHaveLength(1)
  // Leaving the field by going on to a provider must keep both changes.
  await openPill(user, 'Nhà xe')
  await user.click(screen.getByRole('checkbox', { name: 'Nhà xe Demo Bắc Nam (1)' }))
  await waitFor(() => expect(searches.at(-1)?.get('providerId')).toBe(PROVIDER_ID))
  expect(searches.at(-1)?.get('priceMax')).toBe('300000')
})

it('giá từ lớn hơn giá đến thì báo lỗi và không gọi API', async () => {
  const { searches, extra } = searchBackend()
  const { user } = renderRoute(URL, { extra })
  await openPill(user, 'Giá')
  await user.type(screen.getByRole('textbox', { name: 'Giá đến' }), '100000')
  await user.clear(screen.getByRole('textbox', { name: 'Giá từ' }))
  await user.type(screen.getByRole('textbox', { name: 'Giá từ' }), '200000{Enter}')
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

const limousine = trip({
  tripId: '22222222-2222-2222-2222-222222222222',
  providerId: '00000000-0000-0000-0000-00000000a002',
  providerName: 'Limousine Hà Thành',
  vehicleTypeName: 'Limousine 9 chỗ',
  vehicleCategory: 'LIMOUSINE',
  departureTime: '2026-12-17T02:00:00Z',
  durationMinutes: 120,
  priceFrom: 320000,
  seatClasses: [
    { seatClassId: 'l1', name: 'Ghế limousine', amenities: 'Sạc USB, nước uống', price: 320000 },
  ],
})
const compareBox = (name: string) => screen.getByRole('checkbox', { name: `So sánh ${name}` })

it('thẻ chuyến hiện hạng ghế, giá và tiện ích limousine', async () => {
  renderRoute(URL, searchBackend([limousine]))
  expect(await screen.findByText('Limousine 9 chỗ')).toBeInTheDocument()
  expect(screen.getByText(/^Ghế limousine 320\.000/)).toBeInTheDocument()
  expect(screen.getByText('Sạc USB, nước uống')).toBeInTheDocument()
})

it('so sánh hai chuyến cạnh nhau', async () => {
  const { user } = renderRoute(URL, searchBackend([trip(), limousine]))
  await screen.findByText('Limousine 9 chỗ')
  await user.click(compareBox('Nhà xe Demo Bắc Nam 08:00'))
  expect(screen.getByText('Đã chọn 1 chuyến')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'So sánh' })).toBeDisabled()
  await user.click(compareBox('Limousine Hà Thành 09:00'))
  await user.click(screen.getByRole('button', { name: 'So sánh' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'So sánh chuyến' }))
  expect(dialog.getByRole('columnheader', { name: /Nhà xe Demo Bắc Nam/ })).toBeInTheDocument()
  expect(dialog.getByRole('columnheader', { name: /Limousine Hà Thành/ })).toBeInTheDocument()
  expect(dialog.getByText('Rẻ nhất').closest('td')).toHaveTextContent('180.000')
  expect(dialog.getByText('Nhanh nhất').closest('td')).toHaveTextContent('2 giờ')
  expect(dialog.getAllByRole('link', { name: /Đặt vé/ })).toHaveLength(2)
})

it('chỉ chọn tối đa ba chuyến', async () => {
  const trips = ['01', '02', '03', '04'].map((hour) =>
    trip({ tripId: hour, departureTime: `2026-12-17T${hour}:00:00Z` }),
  )
  const { user } = renderRoute(URL, searchBackend(trips))
  await screen.findByText('08:00')
  for (const time of ['08:00', '09:00', '10:00'])
    await user.click(compareBox(`Nhà xe Demo Bắc Nam ${time}`))
  expect(compareBox('Nhà xe Demo Bắc Nam 11:00')).toBeDisabled()
  await user.click(compareBox('Nhà xe Demo Bắc Nam 08:00'))
  expect(compareBox('Nhà xe Demo Bắc Nam 11:00')).toBeEnabled()
})

it('đổi bộ lọc vẫn giữ chuyến đã chọn, đổi điều kiện tìm thì bỏ', async () => {
  const { searches, extra } = searchBackend([trip(), limousine])
  const { user, router } = renderRoute(URL, { extra })
  await screen.findByText('Limousine 9 chỗ')
  await user.click(compareBox('Limousine Hà Thành 09:00'))
  await choose(user, 'Sắp xếp', 'Giá thấp nhất')
  await waitFor(() => expect(searches.at(-1)?.get('sort')).toBe('PRICE_ASC'))
  expect(screen.getByText('Đã chọn 1 chuyến')).toBeInTheDocument()
  await act(() => router.navigate(URL.replace('2026-12-17', '2026-12-18')))
  await waitFor(() => expect(screen.queryByText('Đã chọn 1 chuyến')).not.toBeInTheDocument())
})

it('vừa xoá bộ lọc thì chờ kết quả, không báo nhầm là ngày đó hết chuyến', async () => {
  const all = [trip(), limousine]
  let answer = () => {}
  const { user } = renderRoute(`${URL}&category=COACH`, {
    extra: (url) => {
      if (!url.includes('/trips/search')) return undefined
      if (url.includes('category=')) return json(page([], true, 0, facetsOf(all)))
      return new Promise<Response>((resolve) => {
        answer = () => resolve(json(page(all)))
      })
    },
  })
  await user.click(
    within((await screen.findByText('Không có chuyến khớp bộ lọc')).parentElement!).getByRole(
      'button',
      { name: 'Xoá bộ lọc' },
    ),
  )
  expect(await screen.findByLabelText('Đang tìm chuyến')).toBeInTheDocument()
  expect(screen.queryByText('Không có chuyến phù hợp')).not.toBeInTheDocument()
  act(() => answer())
  expect(await screen.findByText('Limousine 9 chỗ')).toBeInTheDocument()
})

it('đặt vé từ bảng so sánh rồi quay lại vẫn còn các chuyến đã chọn', async () => {
  const { user, router } = renderRoute(URL, searchBackend([trip(), limousine]))
  await screen.findByText('Limousine 9 chỗ')
  await user.click(compareBox('Nhà xe Demo Bắc Nam 08:00'))
  await user.click(compareBox('Limousine Hà Thành 09:00'))
  await user.click(screen.getByRole('button', { name: 'So sánh' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'So sánh chuyến' }))
  await user.click(dialog.getByRole('link', { name: /Đặt vé Limousine/ }))
  await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/trips\//))
  await act(() => router.navigate(-1))
  expect(await screen.findByText('Đã chọn 2 chuyến')).toBeInTheDocument()
  expect(compareBox('Limousine Hà Thành 09:00')).toBeChecked()
  // Another search forgets them for good, also when going back to the first one.
  await act(() => router.navigate(URL.replace('2026-12-17', '2026-12-18')))
  await waitFor(() => expect(screen.queryByText('Đã chọn 2 chuyến')).not.toBeInTheDocument())
  await act(() => router.navigate(-1))
  await screen.findByText('Limousine 9 chỗ')
  expect(screen.queryByText('Đã chọn 2 chuyến')).not.toBeInTheDocument()
})

it('bỏ từng chuyến khỏi bảng so sánh', async () => {
  const { user } = renderRoute(URL, searchBackend([trip(), limousine]))
  await screen.findByText('Limousine 9 chỗ')
  await user.click(compareBox('Nhà xe Demo Bắc Nam 08:00'))
  await user.click(compareBox('Limousine Hà Thành 09:00'))
  await user.click(screen.getByRole('button', { name: 'So sánh' }))
  await user.click(await screen.findByRole('button', { name: 'Bỏ Limousine Hà Thành 09:00' }))
  // One trip is not a comparison: the dialog closes, and does not pop up again with the next choice.
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByText('Đã chọn 1 chuyến')).toBeInTheDocument()
  await user.click(compareBox('Limousine Hà Thành 09:00'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('bảng so sánh dùng số ghế mới nhất', async () => {
  let seats = 12
  const { user } = renderRoute(URL, {
    extra: (url) =>
      url.includes('/trips/search')
        ? json(page([trip({ availableSeats: seats }), limousine]))
        : undefined,
  })
  await screen.findByText('Limousine 9 chỗ')
  await user.click(compareBox('Nhà xe Demo Bắc Nam 08:00'))
  await user.click(compareBox('Limousine Hà Thành 09:00'))
  seats = 3
  await choose(user, 'Sắp xếp', 'Giá thấp nhất')
  await screen.findByText('Còn 3 ghế')
  await user.click(screen.getByRole('button', { name: 'So sánh' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'So sánh chuyến' }))
  expect(dialog.getByRole('cell', { name: '3' })).toBeInTheDocument()
})

it('bộ lọc và danh sách là hai vùng riêng', async () => {
  renderRoute(URL, searchBackend())
  await screen.findByText('Nhà xe Demo Bắc Nam')
  const filters = screen.getByRole('region', { name: 'Sắp xếp và lọc' })
  expect(within(filters).getByRole('button', { name: /^Sắp xếp/ })).toBeInTheDocument()
  const list = screen.getByRole('region', { name: 'Danh sách chuyến' })
  expect(within(list).getByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  expect(within(list).queryByRole('button', { name: /^Sắp xếp/ })).not.toBeInTheDocument()
})

describe('cuộn trang', () => {
  const scrollTo = vi.fn()
  beforeEach(() => {
    scrollTo.mockClear()
    vi.stubGlobal('scrollTo', scrollTo)
    vi.stubGlobal('scrollY', 0)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('đổi bộ lọc thì trang về đầu', async () => {
    const { user } = renderRoute(URL, searchBackend())
    await screen.findByText('Nhà xe Demo Bắc Nam')
    scrollTo.mockClear()
    await choose(user, 'Sắp xếp', 'Giá thấp nhất')
    await waitFor(() => expect(scrollTo).toHaveBeenLastCalledWith(0, 0))
  })

  it('mở chuyến rồi Back thì về đúng chỗ đang xem', async () => {
    const { user, router } = renderRoute(URL, searchBackend())
    const link = await screen.findByRole('link', { name: /Đặt vé/ })
    vi.stubGlobal('scrollY', 900)
    await user.click(link)
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/trips\//))
    await waitFor(() => expect(scrollTo).toHaveBeenLastCalledWith(0, 0))
    vi.stubGlobal('scrollY', 0)
    await act(() => router.navigate(-1))
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await waitFor(() => expect(scrollTo).toHaveBeenLastCalledWith(0, 900))
  })
})

it('nút Đặt vé là nút chính', async () => {
  renderRoute(URL, searchBackend())
  expect(await screen.findByRole('link', { name: /Đặt vé/ })).toHaveAttribute(
    'data-variant',
    'filled',
  )
})

it('đang tải thì hiện 3 khung xám', async () => {
  renderRoute(URL, {
    extra: (url) => (url.includes('/trips/search') ? new Promise<Response>(() => {}) : undefined),
  })
  const loading = await screen.findByRole('status', { name: 'Đang tìm chuyến' })
  expect(within(loading).getAllByTestId('trip-skeleton')).toHaveLength(3)
})

it('mỗi trang một h1, trạng thái trống và lỗi là h2', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { router } = renderRoute(URL, {
    extra: (url) => {
      if (!url.includes('/trips/search')) return undefined
      return url.includes('2026-12-18') ? problem(422, 'VALIDATION_ERROR') : json(page([]))
    },
  })
  expect(
    await screen.findByRole('heading', { level: 2, name: 'Không có chuyến phù hợp' }),
  ).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  await act(() => router.navigate(URL.replace('2026-12-17', '2026-12-18')))
  expect(
    await screen.findByRole('heading', { level: 2, name: 'Chưa tải được danh sách chuyến' }),
  ).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
})

it('điện thoại ghi thời lượng ngắn, vẫn đọc đủ', async () => {
  asPhone()
  renderRoute(URL, searchBackend())
  expect(await screen.findByText('2g30')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByText('2 giờ 30 phút')).toBeInTheDocument()
})

it('ngày không có chuyến nào hoặc lỗi tải thì không bày viên lọc', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let failing = false
  const { router } = renderRoute(URL, {
    extra: (url) =>
      url.includes('/trips/search')
        ? failing
          ? problem(422, 'VALIDATION_ERROR')
          : json(page([]))
        : undefined,
  })
  await screen.findByText('Không có chuyến phù hợp')
  expect(screen.queryByRole('region', { name: 'Sắp xếp và lọc' })).not.toBeInTheDocument()
  failing = true
  await act(() => router.navigate(URL.replace('2026-12-17', '2026-12-18')))
  await screen.findByRole('button', { name: 'Thử lại' })
  expect(screen.queryByRole('region', { name: 'Sắp xếp và lọc' })).not.toBeInTheDocument()
})

describe('thanh tuyến', () => {
  it('tên tuyến là tiêu đề trang và tên tab', async () => {
    renderRoute(URL, searchBackend())
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Bến xe Mỹ Đình đến Bến xe Niệm Nghĩa',
      }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Bến xe Mỹ Đình đến Bến xe Niệm Nghĩa · Transportation Platform')
    expect(screen.getByText('2 khách')).toBeInTheDocument()
  })

  it('bấm Sửa thì mở form điền sẵn ngay tại chỗ', async () => {
    const { user, router } = renderRoute(URL, searchBackend())
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(screen.getByRole('button', { name: 'Sửa' }))
    const origin = screen.getByRole('combobox', { name: 'Điểm đi' })
    expect(origin).toHaveValue(STOP_A.name)
    expect(origin).toHaveFocus()
    expect(screen.getByRole('combobox', { name: 'Điểm đến' })).toHaveValue(STOP_B.name)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(router.state.location.pathname).toBe('/search')
    expect(screen.getByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  })

  it.each(['Đóng', 'Esc'])('đóng form bằng %s thì về thanh tuyến, focus ở Sửa', async (how) => {
    const { user, router } = renderRoute(URL, searchBackend())
    await screen.findByText('Nhà xe Demo Bắc Nam')
    const before = router.state.location.key
    await user.click(screen.getByRole('button', { name: 'Sửa' }))
    if (how === 'Esc') await user.keyboard('{Escape}')
    else await user.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(screen.getByRole('button', { name: 'Sửa' })).toHaveFocus()
    expect(screen.queryByRole('combobox', { name: 'Điểm đi' })).not.toBeInTheDocument()
    expect(router.state.location.key).toBe(before)
  })

  it('Esc khi đang mở lịch trong form chỉ đóng lịch', async () => {
    const { user } = renderRoute(URL, searchBackend())
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(screen.getByRole('button', { name: 'Sửa' }))
    const date = screen.getByRole('button', { name: /^Ngày đi/ })
    await user.click(date)
    await user.keyboard('{Escape}')
    expect(date).toHaveAttribute('aria-expanded', 'false')
    expect(date).toHaveFocus()
  })

  it('tìm lại y như cũ thì form cũng đóng', async () => {
    const { user } = renderRoute(URL.replace('2026-12-17', '2099-12-17'), searchBackend())
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(screen.getByRole('button', { name: 'Sửa' }))
    await user.click(screen.getByRole('button', { name: 'Tìm chuyến' }))
    expect(await screen.findByRole('button', { name: 'Sửa' })).toBeInTheDocument()
  })

  it('đổi số khách trong form thì tìm lại', async () => {
    const { searches, extra } = searchBackend()
    const { user, router } = renderRoute(URL.replace('2026-12-17', '2099-12-17'), { extra })
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(screen.getByRole('button', { name: 'Sửa' }))
    await user.click(screen.getByRole('button', { name: 'Thêm khách' }))
    await user.click(screen.getByRole('button', { name: 'Tìm chuyến' }))
    expect(await screen.findByText('3 khách')).toBeInTheDocument()
    expect(router.state.location.search).toContain('passengers=3')
    await waitFor(() => expect(searches.at(-1)?.get('passengers')).toBe('3'))
  })

  it('lỗi tải thì thanh tuyến vẫn dùng được', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { user } = renderRoute(URL, {
      extra: (url) =>
        url.includes('/trips/search') ? problem(422, 'VALIDATION_ERROR') : undefined,
    })
    await screen.findByRole('button', { name: 'Thử lại' })
    await user.click(screen.getByRole('button', { name: /^Đổi ngày xuất phát/ }))
    expect(screen.getByRole('button', { name: 'Tháng sau' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sửa' }))
    expect(screen.getByRole('combobox', { name: 'Điểm đi' })).toBeInTheDocument()
  })
})

describe('đổi ngày xuất phát', () => {
  // 10:00 on 16/12/2026 in Vietnam; the URL searches 17/12.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T03:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const searchBackend = {
    extra: (url: string) => (url.includes('/trips/search') ? json(page([trip()])) : undefined),
  }
  const dateButton = () => screen.getByRole('button', { name: /^Đổi ngày xuất phát/ })
  const day = (label: string) => screen.getByRole('button', { name: label })

  it('đổi ngày xuất phát ngay trên trang kết quả', async () => {
    const { user, router, fetchMock } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    expect(dateButton()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Tháng 12, 2026')).toBeInTheDocument()
    expect(day('17 tháng 12 năm 2026')).toHaveAttribute('aria-pressed', 'true')
    expect(day('15 tháng 12 năm 2026')).toBeDisabled()
    expect(day('16 tháng 12 năm 2026')).toBeEnabled()

    await user.click(day('20 tháng 12 năm 2026'))
    await waitFor(() => expect(router.state.location.search).toContain('date=2026-12-20'))
    expect(await screen.findByText('Chủ Nhật, 20/12/2026')).toBeInTheDocument()
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u]) => String(u).includes('/trips/search') && String(u).includes('date=2026-12-20'),
        ),
      ).toBe(true),
    )
    expect(dateButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('đổi ngày bỏ nhà xe đã tick, giữ sắp xếp', async () => {
    const { user, router } = renderRoute(
      `${URL}&sort=PRICE_ASC&provider=${PROVIDER_ID}`,
      searchBackend,
    )
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    await user.click(day('20 tháng 12 năm 2026'))
    await waitFor(() => expect(router.state.location.search).toContain('date=2026-12-20'))
    expect(router.state.location.search).not.toContain('provider=')
    expect(router.state.location.search).toContain('sort=PRICE_ASC')
  })

  it('chọn lại đúng ngày đang xem thì chỉ đóng lịch', async () => {
    const { user, router } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    const before = router.state.location.key
    await user.click(dateButton())
    await user.click(day('17 tháng 12 năm 2026'))
    expect(dateButton()).toHaveAttribute('aria-expanded', 'false')
    expect(router.state.location.key).toBe(before)
  })

  it('Back quay về ngày cũ', async () => {
    const { user, router } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    await user.click(day('20 tháng 12 năm 2026'))
    expect(await screen.findByText('Chủ Nhật, 20/12/2026')).toBeInTheDocument()
    await act(() => router.navigate(-1))
    expect(await screen.findByText('Thứ Năm, 17/12/2026')).toBeInTheDocument()
  })

  it('hôm nay tính theo giờ Việt Nam', async () => {
    // 00:30 on 17/12 in Vietnam, still 16/12 in UTC.
    vi.setSystemTime(new Date('2026-12-16T17:30:00Z'))
    const { user } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    expect(day('16 tháng 12 năm 2026')).toBeDisabled()
    expect(day('17 tháng 12 năm 2026')).toBeEnabled()
  })

  it.each(['', '&date=17%2F12%2F2026'])(
    'link thiếu ngày hoặc ngày sai (%j) vẫn mở được trang và lịch',
    async (dateParam) => {
      const noDate = URL.replace('&date=2026-12-17', dateParam)
      const { user } = renderRoute(noDate, searchBackend)
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
      await user.click(dateButton())
      expect(screen.getByText('Tháng 12, 2026')).toBeInTheDocument()
      expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
    },
  )

  it('chọn bằng bàn phím: cùng ngày thì focus về nút', async () => {
    const { user } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    day('17 tháng 12 năm 2026').focus()
    await user.keyboard('{Enter}')
    expect(dateButton()).toHaveAttribute('aria-expanded', 'false')
    expect(dateButton()).toHaveFocus()
  })

  it('chọn bằng bàn phím: ngày khác thì focus về nút trên kết quả mới', async () => {
    const { user } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    day('20 tháng 12 năm 2026').focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Chủ Nhật, 20/12/2026')).toBeInTheDocument()
    await waitFor(() => expect(dateButton()).toHaveFocus())
  })

  it('Esc đóng lịch, focus về nút', async () => {
    const { user } = renderRoute(URL, searchBackend)
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await user.click(dateButton())
    await user.keyboard('{Escape}')
    expect(dateButton()).toHaveAttribute('aria-expanded', 'false')
    expect(dateButton()).toHaveFocus()
  })
})

describe('quay lại từ trang đặt vé', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const backend = (url: string) =>
    url.includes('/trips/search')
      ? json(page([trip()]))
      : url.endsWith('/seats')
        ? json(seatMap())
        : url.includes('/trips/1111')
          ? json(detail())
          : undefined

  it('mũi tên trên trang quay về đúng mục trong lịch sử, để giữ chỗ đang cuộn', async () => {
    const { user, router } = renderRoute(URL, { extra: backend })
    const bookTrip = await screen.findByRole('link', { name: /Đặt vé/ })
    const results = router.state.location.key
    await user.click(bookTrip)
    await user.click(await screen.findByRole('link', { name: 'Kết quả tìm chuyến' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/search'))
    expect(router.state.historyAction).toBe('POP')
    // ScrollRestoration remembers places by this key.
    expect(router.state.location.key).toBe(results)
  })

  it('mở thẳng trang chuyến thì mũi tên là link thường', async () => {
    const { user, router } = renderRoute('/trips/11111111-1111-1111-1111-111111111111', {
      extra: backend,
    })
    await user.click(await screen.findByRole('link', { name: 'Kết quả tìm chuyến' }))
    await waitFor(() => expect(router.state.location.pathname).not.toMatch(/^\/trips/))
    expect(router.state.historyAction).toBe('PUSH')
  })

  it('ở trang chuyến lâu rồi quay lại vẫn thấy ngay danh sách', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let reloading = false
    const { router } = renderRoute(URL, {
      extra: (url) => (reloading ? new Promise<Response>(() => {}) : backend(url)),
    })
    await screen.findByText('Nhà xe Demo Bắc Nam')
    await act(() => router.navigate('/account'))
    await waitFor(() => expect(screen.queryByText('Nhà xe Demo Bắc Nam')).not.toBeInTheDocument())
    await act(() => vi.advanceTimersByTimeAsync(10 * 60_000))
    reloading = true
    await act(() => router.navigate(-1))
    expect(screen.queryByRole('status', { name: 'Đang tìm chuyến' })).not.toBeInTheDocument()
    expect(screen.getByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  })
})

it('lọc bị lỗi thì bộ lọc còn đó để bỏ', async () => {
  const { user } = renderRoute(URL, {
    extra: (url) =>
      url.includes('/trips/search')
        ? url.includes('vehicleCategory') || url.includes('category')
          ? problem(422, 'VALIDATION_ERROR')
          : json(page([trip()]))
        : undefined,
  })
  await screen.findByText('Nhà xe Demo Bắc Nam')
  await choose(user, 'Loại xe', 'Limousine')
  await screen.findByRole('button', { name: 'Thử lại' })
  await user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }))
  expect(await screen.findByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
})

it('tải thêm bị lỗi thì giữ danh sách và nói rõ', async () => {
  const { user } = renderRoute(URL, {
    extra: (url) =>
      url.includes('/trips/search')
        ? url.includes('page=1')
          ? problem(422, 'VALIDATION_ERROR')
          : json(page([trip()], false))
        : undefined,
  })
  await user.click(await screen.findByRole('button', { name: 'Xem thêm' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được thêm chuyến')
  expect(screen.getByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Xem thêm' })).toBeEnabled()
})
