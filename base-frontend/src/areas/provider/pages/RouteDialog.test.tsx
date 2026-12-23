import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ROUTE_ID, json, problemJson, route, stops } from '@/areas/provider/catalog/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (existing = route(), onSave?: Handler): Handler =>
  (url, init) => {
    if (url.includes('/stops/suggestions')) return json(stops)
    if (url.endsWith('/routes') && init.method === 'POST')
      return onSave?.(url, init) ?? json(route(), 201)
    if (url.endsWith(`/routes/${ROUTE_ID}`)) {
      if (init.method === 'PUT') return onSave?.(url, init) ?? json(existing)
      return json(existing)
    }
    if (url.endsWith('/routes')) return json([])
    return undefined
  }

async function addThreeStops(user: ReturnType<typeof renderRoute>['user']) {
  await user.type(await screen.findByLabelText('Tìm điểm dừng'), 'ben')
  for (const stop of stops) {
    await user.click(await screen.findByRole('button', { name: `Thêm ${stop.name}` }))
  }
}

const saved = (fetchMock: ReturnType<typeof renderRoute>['fetchMock'], suffix: string) =>
  callsTo(fetchMock, suffix).filter(([, init]) => init?.method === 'POST' || init?.method === 'PUT')

it('tạo tuyến 3 điểm gửi đúng body theo thứ tự', async () => {
  const { user, fetchMock, router } = renderRoute('/provider/routes/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await user.type(await screen.findByLabelText('Tên tuyến'), 'Hà Nội - Ninh Bình')
  await addThreeStops(user)
  await user.click(screen.getByRole('button', { name: 'Lưu tuyến' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/provider/routes'))
  expect(JSON.parse(String(saved(fetchMock, '/routes')[0]?.[1]?.body))).toEqual({
    name: 'Hà Nội - Ninh Bình',
    stops: [
      { stopId: stops[0].stopId, offsetMin: 0, pickup: true, dropoff: false },
      { stopId: stops[1].stopId, offsetMin: 30, pickup: true, dropoff: true },
      { stopId: stops[2].stopId, offsetMin: 60, pickup: true, dropoff: true },
    ],
  })
})

it('nút lên đổi thứ tự điểm dừng trước khi gửi', async () => {
  const { user, fetchMock } = renderRoute('/provider/routes/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await user.type(await screen.findByLabelText('Tên tuyến'), 'Tuyến thử')
  await addThreeStops(user)
  await user.click(screen.getByRole('button', { name: `Đưa ${stops[2].name} lên` }))
  const minutes = screen.getAllByLabelText('Phút từ điểm đầu')
  await user.clear(minutes[2])
  await user.type(minutes[2], '90')
  await user.click(screen.getByRole('button', { name: 'Lưu tuyến' }))
  await waitFor(() => expect(saved(fetchMock, '/routes')).toHaveLength(1))
  const body = JSON.parse(String(saved(fetchMock, '/routes')[0]?.[1]?.body))
  expect(body.stops.map((s: { stopId: string }) => s.stopId)).toEqual([
    stops[0].stopId,
    stops[2].stopId,
    stops[1].stopId,
  ])
  expect(body.stops.map((s: { offsetMin: number }) => s.offsetMin)).toEqual([0, 60, 90])
})

it('số phút không tăng dần thì báo lỗi, không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/provider/routes/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await user.type(await screen.findByLabelText('Tên tuyến'), 'Tuyến lỗi')
  await addThreeStops(user)
  const minutes = screen.getAllByLabelText('Phút từ điểm đầu')
  await user.clear(minutes[2])
  await user.type(minutes[2], '30')
  await user.click(screen.getByRole('button', { name: 'Lưu tuyến' }))
  expect(await screen.findByText('Số phút phải lớn hơn điểm trước.')).toBeInTheDocument()
  expect(saved(fetchMock, '/routes')).toHaveLength(0)
})

it('tuyến đang có chuyến mở bán khoá danh sách điểm dừng', async () => {
  renderRoute(`/provider/routes/${ROUTE_ID}`, {
    signedInAs: 'provider',
    extra: backend(route({ inUse: true })),
  })
  expect(
    await screen.findByText(/Tuyến đang có chuyến mở bán: chỉ đổi được tên/),
  ).toBeInTheDocument()
  for (const input of screen.getAllByLabelText('Phút từ điểm đầu')) expect(input).toBeDisabled()
  expect(screen.queryByLabelText('Tìm điểm dừng')).not.toBeInTheDocument()
})

it('ROUTE_IN_USE từ server hiện thông báo tiếng Việt', async () => {
  const { user } = renderRoute(`/provider/routes/${ROUTE_ID}`, {
    signedInAs: 'provider',
    extra: backend(route(), () => problemJson(409, 'ROUTE_IN_USE')),
  })
  const minutes = await screen.findAllByLabelText('Phút từ điểm đầu')
  await user.clear(minutes[2])
  await user.type(minutes[2], '120')
  await user.click(screen.getByRole('button', { name: 'Lưu tuyến' }))
  expect(
    await screen.findByText('Tuyến đang có chuyến mở bán, không đổi được điểm dừng.'),
  ).toBeInTheDocument()
})

it('tạo điểm dừng mới gửi cả phường/xã', async () => {
  const created = {
    ...stops[0],
    name: 'Bến xe Cầu Rào',
    ward: 'P. Gia Viên',
    province: 'Hải Phòng',
  }
  const { user, fetchMock } = renderRoute('/provider/routes/new', {
    signedInAs: 'provider',
    extra: (url, init) =>
      url.endsWith('/stops') && init.method === 'POST' ? json(created, 201) : backend()(url, init),
  })
  await user.click(await screen.findByRole('button', { name: 'Tạo điểm dừng mới' }))
  await user.type(screen.getByLabelText('Tên điểm dừng mới'), 'Bến xe Cầu Rào')
  await user.type(screen.getByLabelText('Phường/Xã'), ' P. Gia Viên ')
  await user.type(screen.getByLabelText('Tỉnh/thành'), 'Hải Phòng')
  await user.click(screen.getByRole('button', { name: 'Tạo và thêm' }))
  expect(await screen.findByRole('button', { name: 'Bỏ Bến xe Cầu Rào' })).toBeInTheDocument()
  expect(JSON.parse(String(saved(fetchMock, '/stops')[0]?.[1]?.body))).toEqual({
    name: 'Bến xe Cầu Rào',
    ward: 'P. Gia Viên',
    province: 'Hải Phòng',
  })
})

it('thiếu phường/xã thì báo lỗi, không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/provider/routes/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await user.click(await screen.findByRole('button', { name: 'Tạo điểm dừng mới' }))
  await user.type(screen.getByLabelText('Tên điểm dừng mới'), 'Bến xe Cầu Rào')
  await user.type(screen.getByLabelText('Tỉnh/thành'), 'Hải Phòng')
  await user.click(screen.getByRole('button', { name: 'Tạo và thêm' }))
  expect(
    await screen.findByText('Nhập tên, phường/xã và tỉnh/thành của điểm dừng.'),
  ).toBeInTheDocument()
  expect(saved(fetchMock, '/stops')).toHaveLength(0)
})

it('không tải được tuyến thì báo lỗi ngay trong pop-up', async () => {
  renderRoute(`/provider/routes/${ROUTE_ID}`, {
    signedInAs: 'provider',
    extra: (url) =>
      url.endsWith(`/routes/${ROUTE_ID}`)
        ? problemJson(404, 'ROUTE_NOT_FOUND')
        : url.endsWith('/routes')
          ? json([])
          : undefined,
  })
  const dialog = await screen.findByRole('dialog', { name: 'Sửa tuyến' })
  expect(await within(dialog).findByText('Không tìm thấy tuyến.')).toBeInTheDocument()
})

it('Enter trong ô tìm điểm dừng không lưu tuyến', async () => {
  const { user, fetchMock } = renderRoute('/provider/routes/new', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await user.type(await screen.findByLabelText('Tên tuyến'), 'Tuyến thử')
  await addThreeStops(user)
  await user.type(screen.getByLabelText('Tìm điểm dừng'), '{Enter}')
  expect(saved(fetchMock, '/routes')).toHaveLength(0)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})
