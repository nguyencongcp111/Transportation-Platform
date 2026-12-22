import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ROUTE_ID, json, routeSummary } from '@/areas/provider/catalog/testData'
import {
  LAYOUT_ID,
  VEHICLE_ID,
  layout,
  seatClasses,
  vehicle,
} from '@/areas/provider/fleet/testData'
import { TRIP_ID, trip } from '@/areas/provider/trips/testData'
import { scheduleDates } from '@/areas/provider/trips/tripRules'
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

const [standard, vip] = seatClasses

/** user.type is unreliable for native date and time inputs in jsdom. */
const setValue = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

async function chooseRouteAndVehicle(user: ReturnType<typeof renderRoute>['user']) {
  await screen.findByRole('option', { name: /Hà Nội - Ninh Bình/ })
  await user.selectOptions(screen.getByLabelText('Tuyến'), ROUTE_ID)
  await screen.findByRole('option', { name: /29F-123.45/ })
  await user.selectOptions(screen.getByLabelText('Xe'), VEHICLE_ID)
}

async function fillFares(user: ReturnType<typeof renderRoute>['user'], low = '250000') {
  await user.type(await screen.findByLabelText('Giá vé Thường'), low)
  await user.type(screen.getByLabelText('Giá vé VIP'), '400000')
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
  await screen.findByLabelText('Tuyến')
  expect(screen.queryByLabelText('Giá vé VIP')).not.toBeInTheDocument()
  await chooseRouteAndVehicle(user)
  await user.type(await screen.findByLabelText('Giá vé VIP'), '400000')
  expect(screen.getByLabelText('Giá vé Thường')).toBeInTheDocument()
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
  await user.click(screen.getByLabelText('T6'))
  await user.click(screen.getByLabelText('T2'))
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
  const price = await screen.findByLabelText('Giá vé Thường')
  expect(price).toHaveValue('250000')
  expect(screen.getByLabelText('Giờ đi')).toHaveValue('08:00')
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
  expect(await screen.findByLabelText('Giá vé Thường')).toHaveValue('250000')
  await act(() => router.navigate('/provider/trips'))
  await screen.findByText('Không có chuyến')
  current = trip({ fares: current.fares.map((f) => ({ ...f, price: 300_000 })) })
  await act(() => router.navigate(`/provider/trips/${TRIP_ID}`))
  expect(await screen.findByLabelText('Giá vé Thường')).toHaveValue('300000')
})

it('lưu lỗi vì máy chủ sập thì vẫn giữ dữ liệu đang nhập', async () => {
  let down = false
  const { user, fetchMock } = renderRoute(`/provider/trips/${TRIP_ID}`, {
    signedInAs: 'provider',
    extra: (url, init) =>
      down && url.endsWith(`/trips/${TRIP_ID}`) ? json({ status: 404 }, 404) : backend()(url, init),
  })
  const price = await screen.findByLabelText('Giá vé Thường')
  await user.clear(price)
  await user.type(price, '270000')
  down = true
  await user.click(screen.getByRole('button', { name: 'Lưu chuyến' }))
  await screen.findByRole('alert')
  await waitFor(() => expect(callsTo(fetchMock, `/trips/${TRIP_ID}`).length).toBeGreaterThan(2))
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)))
  expect(screen.getByLabelText('Giá vé Thường')).toHaveValue('270000')
})

it('chuyến đang bán khoá form', async () => {
  renderRoute(`/provider/trips/${TRIP_ID}`, {
    signedInAs: 'provider',
    extra: backend(undefined, trip({ status: 'ON_SALE', editable: false })),
  })
  expect(await screen.findByText(/Chuyến đã mở bán nên không sửa được/)).toBeInTheDocument()
  expect(screen.getByLabelText('Giờ đi')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Lưu chuyến' })).not.toBeInTheDocument()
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
