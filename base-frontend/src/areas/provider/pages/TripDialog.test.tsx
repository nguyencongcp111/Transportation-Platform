import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ApiError } from '@/shared/api/ApiError'
import { tripErrorMessage } from '@/areas/provider/trips/tripErrors'
import { ROUTE_ID, json, routeSummary } from '@/areas/provider/catalog/testData'
import {
  LAYOUT_ID,
  VEHICLE_ID,
  layout,
  seatClasses,
  vehicle,
} from '@/areas/provider/fleet/testData'
import { TRIP_ID, trip } from '@/areas/provider/trips/testData'
import { futureScheduleDates, scheduleDates } from '@/areas/provider/trips/tripRules'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (onSave?: Handler, existing = trip()): Handler =>
  (url, init) => {
    if (/\/providers\/me\/(trips|trip-schedules)/.test(url) && init.method && init.method !== 'GET')
      return onSave?.(url, init) ?? json(trip(), 201)
    if (url.endsWith(`/trips/${TRIP_ID}`)) return json(existing)
    if (url.includes('/providers/me/trips?'))
      return json({ content: [], totalPages: 0, last: true })
    if (url.endsWith('/routes')) return json([routeSummary()])
    if (url.endsWith('/vehicles')) return json([vehicle()])
    if (url.endsWith(`/seat-layouts/${LAYOUT_ID}`)) return json(layout())
    return undefined
  }

const saves = (fetchMock: ReturnType<typeof renderRoute>['fetchMock'], suffix: string) =>
  callsTo(fetchMock, suffix).filter(([, init]) => init?.method && init.method !== 'GET')

/** The list behind the dialog has fields with the same names. */
const dialog = () => within(screen.getByRole('dialog'))
const openDialog = async () => within(await screen.findByRole('dialog'))

const [standard, vip] = seatClasses

/** user.type is unreliable for native date and time inputs in jsdom. */
const setValue = (label: string, value: string) =>
  fireEvent.change(dialog().getByLabelText(label), { target: { value } })

async function chooseRouteAndVehicle(user: ReturnType<typeof renderRoute>['user']) {
  await (await openDialog()).findByRole('option', { name: /Hà Nội - Ninh Bình/ })
  await user.selectOptions(dialog().getByLabelText('Tuyến'), ROUTE_ID)
  await (await openDialog()).findByRole('option', { name: /29F-123.45/ })
  await user.selectOptions(dialog().getByLabelText('Xe'), VEHICLE_ID)
}

async function fillFares(user: ReturnType<typeof renderRoute>['user'], low = '250000') {
  await user.type(await (await openDialog()).findByLabelText('Giá vé Thường'), low)
  await user.type(dialog().getByLabelText('Giá vé VIP'), '400000')
}

const fares = [
  { seatClassId: standard.seatClassId, price: 250000 },
  { seatClassId: vip.seatClassId, price: 400000 },
]

it('tạo chuyến một ngày gửi đúng body', async () => {
  const { user, fetchMock, router } = renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await chooseRouteAndVehicle(user)
  setValue('Ngày đi', '2030-12-20')
  setValue('Giờ đi', '08:00')
  await fillFares(user)
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/provider/trips'))
  expect(JSON.parse(String(saves(fetchMock, '/providers/me/trips')[0]?.[1]?.body))).toEqual({
    routeId: ROUTE_ID,
    vehicleId: VEHICLE_ID,
    departureDate: '2030-12-20',
    departureTime: '08:00',
    fares,
  })
})

it('chọn xe thì hiện ô giá theo hạng ghế của xe đó', async () => {
  const { user } = renderRoute('/provider/trips/new', { signedInAs: 'provider', extra: backend() })
  await (await openDialog()).findByLabelText('Tuyến')
  expect(screen.queryByLabelText('Giá vé VIP')).not.toBeInTheDocument()
  await chooseRouteAndVehicle(user)
  await user.type(await (await openDialog()).findByLabelText('Giá vé VIP'), '400000')
  expect(dialog().getByLabelText('Giá vé Thường')).toBeInTheDocument()
  expect(screen.getByText(/400\.000/)).toBeInTheDocument()
})

it('lặp theo lịch hiện số chuyến và gửi daysOfWeek', async () => {
  const { user, fetchMock, router } = renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: backend(() => json({ scheduleId: 'lich-1', tripCount: 4, dates: [] }, 201)),
  })
  await chooseRouteAndVehicle(user)
  await user.click(screen.getByRole('radio', { name: 'Lặp theo lịch' }))
  setValue('Từ ngày', '2030-12-23') // a Monday
  setValue('Đến ngày', '2031-01-05')
  setValue('Giờ đi', '08:00')
  await user.click(dialog().getByLabelText('T6'))
  await user.click(dialog().getByLabelText('T2'))
  expect(screen.getByText('Sẽ tạo 4 chuyến nháp.')).toBeInTheDocument()
  await fillFares(user)
  await user.click(screen.getByRole('button', { name: 'Tạo lịch' }))
  await waitFor(() => expect(router.state.location.search).toContain('scheduleId=lich-1'))
  expect(JSON.parse(String(saves(fetchMock, '/trip-schedules')[0]?.[1]?.body))).toEqual({
    routeId: ROUTE_ID,
    vehicleId: VEHICLE_ID,
    departureTime: '08:00',
    startDate: '2030-12-23',
    endDate: '2031-01-05',
    daysOfWeek: [1, 5],
    fares,
  })
})

it('thiếu giá hoặc giá dưới 1.000 thì không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await chooseRouteAndVehicle(user)
  setValue('Ngày đi', '2030-12-20')
  setValue('Giờ đi', '08:00')
  await fillFares(user, '999')
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  expect(await screen.findByText('Giá từ 1.000 đến 100.000.000 ₫.')).toBeInTheDocument()
  expect(saves(fetchMock, '/providers/me/trips')).toHaveLength(0)
})

it('trùng lịch hiện các ngày bị trùng', async () => {
  const conflict = {
    status: 409,
    code: 'VEHICLE_SCHEDULE_CONFLICT',
    conflicts: [{ date: '2030-12-25' }, { date: '2030-12-28' }],
  }
  const { user } = renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: backend(
      () =>
        new Response(JSON.stringify(conflict), {
          status: 409,
          headers: { 'Content-Type': 'application/problem+json' },
        }),
    ),
  })
  await chooseRouteAndVehicle(user)
  setValue('Ngày đi', '2030-12-25')
  setValue('Giờ đi', '08:00')
  await fillFares(user)
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  expect(
    await screen.findByText('Xe đã có chuyến trùng giờ vào: 25/12/2030, 28/12/2030.'),
  ).toBeInTheDocument()
})

it('sửa chuyến nháp điền sẵn dữ liệu và gửi PUT', async () => {
  const { user, fetchMock } = renderRoute(`/provider/trips/${TRIP_ID}`, {
    signedInAs: 'provider',
    extra: backend(),
  })
  const price = await (await openDialog()).findByLabelText('Giá vé Thường')
  expect(price).toHaveValue('250000')
  expect(dialog().getByLabelText('Giờ đi')).toHaveValue('08:00')
  await user.clear(price)
  await user.type(price, '270000')
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  await waitFor(() => expect(saves(fetchMock, `/trips/${TRIP_ID}`)).toHaveLength(1))
  const [, init] = saves(fetchMock, `/trips/${TRIP_ID}`)[0]
  expect(init?.method).toBe('PUT')
  expect(JSON.parse(String(init?.body)).fares[0].price).toBe(270000)
})

it('mở lại form lấy giá mới nhất, không dùng bản đã lưu tạm', async () => {
  let current = trip()
  const { router } = renderRoute(`/provider/trips/${TRIP_ID}`, {
    signedInAs: 'provider',
    extra: (url, init) =>
      url.endsWith(`/trips/${TRIP_ID}`) ? json(current) : backend()(url, init),
  })
  expect(await (await openDialog()).findByLabelText('Giá vé Thường')).toHaveValue('250000')
  await act(() => router.navigate('/provider/trips'))
  await screen.findByText('Không có chuyến xe')
  current = trip({ fares: current.fares.map((f) => ({ ...f, price: 300_000 })) })
  await act(() => router.navigate(`/provider/trips/${TRIP_ID}`))
  expect(await (await openDialog()).findByLabelText('Giá vé Thường')).toHaveValue('300000')
})

it('lưu lỗi vì máy chủ sập thì vẫn giữ dữ liệu đang nhập', async () => {
  let down = false
  const { user, fetchMock } = renderRoute(`/provider/trips/${TRIP_ID}`, {
    signedInAs: 'provider',
    extra: (url, init) =>
      down && url.endsWith(`/trips/${TRIP_ID}`) ? json({ status: 404 }, 404) : backend()(url, init),
  })
  const price = await (await openDialog()).findByLabelText('Giá vé Thường')
  await user.clear(price)
  await user.type(price, '270000')
  down = true
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  await screen.findByRole('alert')
  await waitFor(() => expect(callsTo(fetchMock, `/trips/${TRIP_ID}`).length).toBeGreaterThan(2))
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)))
  expect(dialog().getByLabelText('Giá vé Thường')).toHaveValue('270000')
})

it('chuyến đang bán khoá form', async () => {
  renderRoute(`/provider/trips/${TRIP_ID}`, {
    signedInAs: 'provider',
    extra: backend(undefined, trip({ status: 'ON_SALE', editable: false })),
  })
  expect(await screen.findByText(/Chuyến đã mở bán nên không sửa được/)).toBeInTheDocument()
  expect(dialog().getByLabelText('Giờ đi')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Lưu chuyến' })).not.toBeInTheDocument()
})

it('không tải được tuyến hoặc xe thì báo lỗi và cho thử lại', async () => {
  let down = true
  const { user } = renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: (url, init) =>
      down && (url.endsWith('/routes') || url.endsWith('/vehicles'))
        ? json({ status: 400 }, 400)
        : backend()(url, init),
  })
  expect(await screen.findByText('Không tải được danh sách tuyến và xe.')).toBeInTheDocument()
  down = false
  await user.click(dialog().getByRole('button', { name: 'Thử lại' }))
  expect(
    await (await openDialog()).findByRole('option', { name: /Hà Nội - Ninh Bình/ }),
  ).toBeInTheDocument()
  expect(
    await (await openDialog()).findByRole('option', { name: /29F-123.45/ }),
  ).toBeInTheDocument()
  expect(screen.queryByText('Không tải được danh sách tuyến và xe.')).not.toBeInTheDocument()
})

it('chưa có tuyến hoặc xe thì dẫn tới trang tạo', async () => {
  renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: (url, init) =>
      url.endsWith('/routes') || url.endsWith('/vehicles') ? json([]) : backend()(url, init),
  })
  expect(await screen.findByRole('link', { name: 'Tạo tuyến' })).toHaveAttribute(
    'href',
    '/provider/routes/new',
  )
  expect(await screen.findByRole('link', { name: 'Thêm xe' })).toHaveAttribute(
    'href',
    '/provider/vehicles',
  )
})

it('số chuyến xem trước bỏ giờ đã qua', () => {
  const now = new Date('2026-12-16T03:00:00Z') // Wednesday 10:00 in Vietnam
  const everyDay = [1, 2, 3, 4, 5, 6, 7]
  const dates = (time: string) =>
    futureScheduleDates('2026-12-16', '2026-12-17', everyDay, time, now)
  expect(dates('08:00')).toEqual(['2026-12-17'])
  expect(dates('10:00')).toEqual(['2026-12-17']) // the server wants a departure after now
  expect(dates('10:01')).toEqual(['2026-12-16', '2026-12-17'])
  expect(dates('')).toEqual(['2026-12-16', '2026-12-17'])
})

it('lịch chỉ còn giờ đã qua thì báo lỗi, không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/provider/trips/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await chooseRouteAndVehicle(user)
  await user.click(screen.getByRole('radio', { name: 'Lặp theo lịch' }))
  setValue('Từ ngày', '2020-01-06') // a Monday
  setValue('Đến ngày', '2020-01-06')
  setValue('Giờ đi', '08:00')
  await user.click(dialog().getByLabelText('T2'))
  expect(screen.getByText('Sẽ tạo 0 chuyến nháp.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Tạo lịch' }))
  expect(
    await screen.findByText('Không còn chuyến nào ở tương lai trong các ngày đã chọn.'),
  ).toBeInTheDocument()
  expect(saves(fetchMock, '/trip-schedules')).toHaveLength(0)
})

const START_AFTER_END = 'Ngày bắt đầu không được sau ngày kết thúc.'

async function openReversedSchedule() {
  const rendered = renderRoute('/provider/trips/new', { signedInAs: 'provider', extra: backend() })
  await chooseRouteAndVehicle(rendered.user)
  await rendered.user.click(screen.getByRole('radio', { name: 'Lặp theo lịch' }))
  setValue('Từ ngày', '2030-12-20')
  setValue('Đến ngày', '2030-12-10')
  setValue('Giờ đi', '08:00')
  await fillFares(rendered.user)
  return rendered
}

it('ngày bắt đầu sau ngày kết thúc thì báo ngay và không gọi API', async () => {
  const { user, fetchMock } = await openReversedSchedule()
  expect(dialog().getByLabelText('Từ ngày')).toHaveAccessibleDescription(START_AFTER_END)
  expect(screen.queryByText('Sẽ tạo 0 chuyến nháp.')).not.toBeInTheDocument()
  await user.click(dialog().getByLabelText('T2'))
  await user.click(screen.getByRole('button', { name: 'Tạo lịch' }))
  expect(screen.getByText(START_AFTER_END)).toBeInTheDocument()
  expect(saves(fetchMock, '/trip-schedules')).toHaveLength(0)
})

it('sửa lại ngày thì hết báo lỗi', async () => {
  const { user } = await openReversedSchedule()
  await user.click(screen.getByRole('button', { name: 'Tạo lịch' }))
  setValue('Đến ngày', '2030-12-27')
  expect(screen.queryByText(START_AFTER_END)).not.toBeInTheDocument()
  expect(screen.getByText(/Sẽ tạo \d+ chuyến nháp/)).toBeInTheDocument()
})

it('chuyển về Một ngày thì ngày kết thúc cũ không chặn', async () => {
  const { user, fetchMock } = await openReversedSchedule()
  await user.click(screen.getByRole('radio', { name: 'Một ngày' }))
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  await waitFor(() => expect(saves(fetchMock, '/providers/me/trips')).toHaveLength(1))
})

it('lỗi nhập liệu của lịch hiện tiếng Việt', () => {
  const invalid = (field: string) =>
    tripErrorMessage(
      new ApiError({
        status: 422,
        title: 'x',
        code: 'VALIDATION_ERROR',
        body: { errors: [{ field }] },
      }),
    )
  expect(
    tripErrorMessage(
      new ApiError({ status: 422, title: 'x', code: 'START_DATE_AFTER_END_DATE', body: {} }),
    ),
  ).toBe(START_AFTER_END)
  expect(invalid('endDate')).toBe('Lịch kéo dài tối đa 62 ngày.')
  expect(invalid('daysOfWeek')).toBe('Không còn chuyến nào ở tương lai trong các ngày đã chọn.')
})

it('scheduleDates khớp với server, kể cả khi qua năm mới', () => {
  expect(scheduleDates('2026-12-21', '2027-01-03', [1, 5])).toEqual([
    '2026-12-21',
    '2026-12-25',
    '2026-12-28',
    '2027-01-01',
  ])
  expect(scheduleDates('2026-12-27', '2026-12-27', [7])).toEqual(['2026-12-27'])
  expect(scheduleDates('2026-12-21', '2026-12-20', [1])).toEqual([])
})
