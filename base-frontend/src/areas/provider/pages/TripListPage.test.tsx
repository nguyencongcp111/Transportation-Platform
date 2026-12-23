import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, routeSummary } from '@/areas/provider/catalog/testData'
import { TRIP_ID, page, trip, tripSummary } from '@/areas/provider/trips/testData'
import type { TripSummary } from '@/areas/provider/trips/types'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const SECOND = '00000000-0000-0000-0000-00000000a702'
const THIRD = '00000000-0000-0000-0000-00000000a703'

const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ status, ...body }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

/** Keeps the trips in memory so a refetch shows the effect of an action. */
function backend(trips: TripSummary[], override?: Handler): Handler {
  return (url, init) => {
    const custom = override?.(url, init)
    if (custom) return custom
    const id = trips.find((t) => url.includes(t.tripId))?.tripId
    const change = (patch: Partial<TripSummary>) => {
      const index = trips.findIndex((t) => t.tripId === id)
      trips[index] = { ...trips[index], ...patch }
      return json(trip({ tripId: id }))
    }
    if (url.endsWith('/opening'))
      return change({ status: 'ON_SALE', editable: false, openingPending: false })
    if (url.endsWith('/sale-state')) {
      const closed = JSON.parse(String(init.body)).status === 'SALE_CLOSED'
      return change({ status: closed ? 'SALE_CLOSED' : 'ON_SALE' })
    }
    if (init.method === 'DELETE') {
      trips.splice(0, trips.length, ...trips.filter((t) => t.tripId !== id))
      return new Response(null, { status: 204 })
    }
    if (url.includes('/providers/me/trips?')) return json(page([...trips]))
    if (url.endsWith('/routes')) return json([routeSummary()])
    return undefined
  }
}

const render = (extra: Handler, path = '/provider/trips') =>
  renderRoute(path, { signedInAs: 'provider', extra })

const openings = (fetchMock: ReturnType<typeof render>['fetchMock']) =>
  callsTo(fetchMock, '/opening').map(([url]) => String(url).split('/').at(-2))

const threeDrafts = () => [
  tripSummary(),
  tripSummary({ tripId: SECOND, departureDate: '2030-12-21' }),
  tripSummary({ tripId: THIRD, departureDate: '2030-12-22' }),
]

/** The table row of the trip departing on this dd/MM/yyyy date. */
const row = async (date: string) =>
  within((await screen.findByText(new RegExp(date))).closest('tr')!)

it('mở bán gọi opening rồi hiện Đang bán', async () => {
  const { user, fetchMock } = render(backend([tripSummary()]))
  expect(await screen.findByText('Hà Nội - Ninh Bình')).toBeInTheDocument()
  expect((await row('20/12/2030')).getByText('Nháp')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Mở bán chuyến 08:00 20/12/2030' }))
  await waitFor(async () =>
    expect((await row('20/12/2030')).getByText('Đang bán')).toBeInTheDocument(),
  )
  expect(openings(fetchMock)).toEqual([TRIP_ID])
})

it('dừng bán gửi SALE_CLOSED, mở bán lại gửi OPEN', async () => {
  const { user, fetchMock } = render(backend([tripSummary({ status: 'ON_SALE', editable: false })]))
  await user.click(await screen.findByRole('button', { name: 'Dừng bán chuyến 08:00 20/12/2030' }))
  expect(await (await row('20/12/2030')).findByText('Dừng bán')).toBeInTheDocument()
  await user.click(
    await screen.findByRole('button', { name: 'Mở bán lại chuyến 08:00 20/12/2030' }),
  )
  await screen.findByRole('button', { name: 'Dừng bán chuyến 08:00 20/12/2030' })
  const sent = callsTo(fetchMock, '/sale-state').map(([, init]) => JSON.parse(String(init?.body)))
  expect(sent).toEqual([{ status: 'SALE_CLOSED' }, { status: 'OPEN' }])
})

it('mở bán nhiều chuyến gọi lần lượt và hiện kết quả', async () => {
  const { user, fetchMock } = render(
    backend(threeDrafts(), (url) =>
      url.includes(SECOND) && url.endsWith('/opening')
        ? problem(409, { code: 'TRIP_NOT_OPENABLE', reason: 'MISSING_FARE' })
        : undefined,
    ),
  )
  await user.click(await screen.findByLabelText('Chọn tất cả chuyến nháp trên trang này'))
  await user.click(screen.getByRole('button', { name: 'Mở bán 3 chuyến' }))
  expect(await screen.findByText('Đã mở bán 2/3 chuyến.')).toBeInTheDocument()
  expect(
    screen.getByText(/08:00 21\/12\/2030: Có hạng ghế của xe chưa đặt giá/),
  ).toBeInTheDocument()
  expect(openings(fetchMock)).toEqual([TRIP_ID, SECOND, THIRD])
})

it('dừng mở bán hàng loạt khi hệ thống đặt vé không phản hồi', async () => {
  const { user, fetchMock } = render(
    backend(threeDrafts(), (url) =>
      url.includes(SECOND) && url.endsWith('/opening')
        ? problem(503, { code: 'BOOKING_UNAVAILABLE' })
        : undefined,
    ),
  )
  await user.click(await screen.findByLabelText('Chọn tất cả chuyến nháp trên trang này'))
  await user.click(screen.getByRole('button', { name: 'Mở bán 3 chuyến' }))
  expect(await screen.findByText('Đã mở bán 1/3 chuyến.')).toBeInTheDocument()
  expect(screen.getByText(/Hệ thống đặt vé không phản hồi/)).toBeInTheDocument()
  expect(openings(fetchMock)).toEqual([TRIP_ID, SECOND])
})

it('chuyến chờ mở bán hiện nút thử lại, không sửa hay xoá được', async () => {
  const { user, fetchMock } = render(
    backend([tripSummary({ editable: false, openingPending: true })]),
  )
  expect(await screen.findByText('Đang chờ mở bán')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Xoá/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Thử mở bán lại chuyến 08:00 20/12/2030' }))
  await waitFor(() => expect(openings(fetchMock)).toEqual([TRIP_ID]))
})

it('chuyến chờ mở bán đã qua giờ đi thì xoá được, không mời thử lại', async () => {
  const { user } = render(
    backend([
      tripSummary({
        editable: false,
        openingPending: true,
        departureDate: '2020-01-01',
        departureAt: '2020-01-01T01:00:00Z',
        arrivalAt: '2020-01-01T02:50:00Z',
      }),
    ]),
  )
  await user.click(await screen.findByRole('button', { name: 'Xoá chuyến 08:00 01/01/2020' }))
  expect(screen.queryByRole('button', { name: /^Thử mở bán lại/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^Xác nhận xoá/ }))
  expect(await screen.findByText('Không có chuyến xe')).toBeInTheDocument()
})

it('xoá chuyến nháp cần xác nhận', async () => {
  const { user, fetchMock } = render(backend([tripSummary()]))
  const deletes = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')
  await user.click(await screen.findByRole('button', { name: 'Xoá chuyến 08:00 20/12/2030' }))
  expect(deletes()).toHaveLength(0)
  await user.click(screen.getByRole('button', { name: 'Xác nhận xoá chuyến 08:00 20/12/2030' }))
  expect(await screen.findByText('Không có chuyến xe')).toBeInTheDocument()
  expect(deletes()).toHaveLength(1)
})

it('huỷ xác nhận xoá', async () => {
  const { user, fetchMock } = render(backend([tripSummary()]))
  await user.click(await screen.findByRole('button', { name: 'Xoá chuyến 08:00 20/12/2030' }))
  // It takes the place of "Xoá" at the end of the row, so a double click never deletes.
  const buttons = (await row('20/12/2030')).getAllByRole('button')
  expect(buttons.at(-1)).toHaveTextContent('Không xoá')
  await user.click(buttons.at(-1)!)
  expect(
    await screen.findByRole('button', { name: 'Xoá chuyến 08:00 20/12/2030' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Xác nhận xoá/ })).not.toBeInTheDocument()
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(0)
})

it('trang vượt quá số trang thì về trang cuối', async () => {
  const { router } = render(
    backend([], (url) => {
      if (!url.includes('/providers/me/trips?')) return undefined
      return url.includes('page=0')
        ? json({ ...page([tripSummary()]), totalElements: 20 })
        : json({ ...page([]), page: 1, totalElements: 20, first: false })
    }),
    '/provider/trips?from=2030-12-01&page=1',
  )
  expect(await screen.findByText('Hà Nội - Ninh Bình')).toBeInTheDocument()
  expect(router.state.location.search).toBe('?from=2030-12-01')
})

it('khoảng ngày sai hiện lỗi tiếng Việt', async () => {
  render(
    backend([], (url) =>
      url.includes('/providers/me/trips?')
        ? problem(422, { code: 'VALIDATION_ERROR', errors: [{ field: 'to' }] })
        : undefined,
    ),
  )
  expect(
    await screen.findByText(
      'Đến ngày phải từ ngày bắt đầu trở đi và cách tối đa 92 ngày.',
      {},
      { timeout: 10_000 },
    ),
  ).toBeInTheDocument()
})

it('lọc theo scheduleId và khoảng ngày từ URL', async () => {
  const { fetchMock } = render(
    backend([tripSummary({ scheduleId: 'lich-1' })]),
    '/provider/trips?scheduleId=lich-1&from=2030-12-01&to=2030-12-31',
  )
  expect(await screen.findByText(/Đang xem các chuyến của một lịch lặp/)).toBeInTheDocument()
  const url = fetchMock.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/me/trips?'))
  expect(url).toContain('scheduleId=lich-1')
  expect(url).toContain('from=2030-12-01')
  expect(url).toContain('to=2030-12-31')
})

it('menu Nhà xe có mục Chuyến xe', async () => {
  render(backend([]))
  expect(await screen.findByRole('link', { name: 'Chuyến xe' })).toHaveAttribute(
    'href',
    '/provider/trips',
  )
})

it('Thêm chuyến mở pop-up, Huỷ giữ nguyên bộ lọc', async () => {
  const search = '?from=2030-12-01&status=DRAFT'
  const { user, router } = render(backend([tripSummary()]), `/provider/trips${search}`)
  await user.click(await screen.findByRole('link', { name: 'Thêm chuyến' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Thêm chuyến' }))
  expect(router.state.location.pathname).toBe('/provider/trips/new')
  await user.click(dialog.getByRole('button', { name: 'Huỷ' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(router.state.location.pathname + router.state.location.search).toBe(
    `/provider/trips${search}`,
  )
})

it('đang chọn chuyến nháp rồi mở pop-up và huỷ thì vẫn còn chọn', async () => {
  const { user } = render(backend(threeDrafts()))
  await user.click(await screen.findByLabelText('Chọn chuyến 08:00 20/12/2030'))
  await user.click(screen.getByRole('link', { name: 'Sửa chuyến 08:00 21/12/2030' }))
  await screen.findByRole('dialog', { name: 'Sửa chuyến' })
  await user.click(screen.getByRole('button', { name: 'Đóng' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByLabelText('Chọn chuyến 08:00 20/12/2030')).toBeChecked()
  expect(screen.getByRole('button', { name: 'Mở bán 1 chuyến' })).toBeInTheDocument()
})
