import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, problemJson } from '@/areas/provider/catalog/testData'
import { VEHICLE_ID, layoutSummary, vehicle, vehicleTypes } from '@/areas/provider/fleet/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (onSave?: Handler): Handler =>
  (url, init) => {
    if ((init.method === 'POST' || init.method === 'PUT') && url.includes('/vehicles'))
      return onSave?.(url, init) ?? json(vehicle(), 201)
    if (url.endsWith('/vehicles')) return json([vehicle()])
    if (url.endsWith('/providers/me/vehicle-types')) return json(vehicleTypes)
    if (url.endsWith('/providers/me/seat-layouts')) return json([layoutSummary])
    return undefined
  }

const saves = (fetchMock: ReturnType<typeof renderRoute>['fetchMock'], suffix: string) =>
  callsTo(fetchMock, suffix).filter(([, init]) => init?.method === 'POST' || init?.method === 'PUT')

async function fill(user: ReturnType<typeof renderRoute>['user'], plate: string) {
  await user.type(await screen.findByLabelText('Biển số'), plate)
  await user.selectOptions(screen.getByLabelText('Loại xe'), vehicleTypes[0].vehicleTypeId)
  await user.selectOptions(screen.getByLabelText('Sơ đồ ghế'), layoutSummary.layoutId)
}

it('hiện xe với loại và sơ đồ', async () => {
  renderRoute('/provider/vehicles', { signedInAs: 'provider', extra: backend() })
  expect(await screen.findByText('29F-123.45')).toBeInTheDocument()
  expect(screen.getAllByText('Limousine').length).toBeGreaterThan(0)
  expect(screen.getByRole('cell', { name: 'Giường nằm mini (4 chỗ)' })).toBeInTheDocument()
})

it('thêm xe gửi đúng body', async () => {
  const { user, fetchMock } = renderRoute('/provider/vehicles', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await fill(user, '30A-678.90')
  await user.click(screen.getByRole('button', { name: 'Thêm xe' }))
  await waitFor(() => expect(saves(fetchMock, '/vehicles')).toHaveLength(1))
  expect(JSON.parse(String(saves(fetchMock, '/vehicles')[0][1]?.body))).toEqual({
    plate: '30A-678.90',
    vehicleTypeId: vehicleTypes[0].vehicleTypeId,
    layoutId: layoutSummary.layoutId,
  })
})

it('biển số sai dạng không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/provider/vehicles', {
    signedInAs: 'provider',
    extra: backend(),
  })
  await fill(user, 'ABC')
  await user.click(screen.getByRole('button', { name: 'Thêm xe' }))
  expect(await screen.findByText('Biển số không hợp lệ, ví dụ 29F-123.45.')).toBeInTheDocument()
  expect(saves(fetchMock, '/vehicles')).toHaveLength(0)
})

it('PLATE_ALREADY_REGISTERED hiện dưới ô biển số', async () => {
  const { user } = renderRoute('/provider/vehicles', {
    signedInAs: 'provider',
    extra: backend(() => problemJson(409, 'PLATE_ALREADY_REGISTERED')),
  })
  await fill(user, '30A-678.90')
  await user.click(screen.getByRole('button', { name: 'Thêm xe' }))
  expect(await screen.findByText('Biển số này đã được đăng ký.')).toBeInTheDocument()
  expect(screen.getByLabelText('Biển số')).toHaveAttribute('aria-invalid', 'true')
})

it('VEHICLE_IN_USE khi đổi sơ đồ hiện thông báo', async () => {
  const { user, fetchMock } = renderRoute('/provider/vehicles', {
    signedInAs: 'provider',
    extra: backend(() => problemJson(409, 'VEHICLE_IN_USE')),
  })
  await user.click(await screen.findByRole('button', { name: 'Sửa 29F-123.45' }))
  await user.click(screen.getByRole('button', { name: 'Lưu xe' }))
  expect(
    await screen.findByText('Xe đang có chuyến mở bán, không đổi được sơ đồ ghế.'),
  ).toBeInTheDocument()
  expect(saves(fetchMock, `/vehicles/${VEHICLE_ID}`)).toHaveLength(1)
})
