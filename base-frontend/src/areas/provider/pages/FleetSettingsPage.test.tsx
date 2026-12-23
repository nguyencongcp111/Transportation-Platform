import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, problemJson } from '@/areas/provider/catalog/testData'
import { seatClasses, vehicleTypes } from '@/areas/provider/fleet/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (onPost?: Handler): Handler =>
  (url, init) => {
    if (init.method === 'POST' && url.includes('/providers/me/')) return onPost?.(url, init)
    if (url.endsWith('/providers/me/seat-classes')) return json(seatClasses)
    if (url.endsWith('/providers/me/vehicle-types')) return json(vehicleTypes)
    return undefined
  }

const open = async (user: ReturnType<typeof renderRoute>['user'], name: string) => {
  await user.click(await screen.findByRole('button', { name }))
  return within(await screen.findByRole('dialog', { name }))
}

const posts = (fetchMock: ReturnType<typeof renderRoute>['fetchMock'], suffix: string) =>
  callsTo(fetchMock, suffix).filter(([, init]) => init?.method === 'POST')

it('tạo hạng ghế gửi tiện ích dạng mảng', async () => {
  const { user, fetchMock } = renderRoute('/provider/fleet', {
    signedInAs: 'provider',
    extra: backend(() =>
      json({ seatClassId: 'x', name: 'Giường VIP', amenities: ['Wifi', 'Chăn'] }, 201),
    ),
  })
  expect(await screen.findByText('VIP')).toBeInTheDocument()
  const dialog = await open(user, 'Thêm hạng ghế')
  await user.type(dialog.getByLabelText('Tên hạng ghế'), 'Giường VIP')
  await user.type(dialog.getByLabelText('Tiện ích'), 'Wifi, Chăn,  ')
  await user.click(dialog.getByRole('button', { name: 'Thêm hạng ghế' }))
  await waitFor(() => expect(posts(fetchMock, '/providers/me/seat-classes')).toHaveLength(1))
  expect(JSON.parse(String(posts(fetchMock, '/providers/me/seat-classes')[0][1]?.body))).toEqual({
    name: 'Giường VIP',
    amenities: ['Wifi', 'Chăn'],
  })
})

it('trùng tên hạng ghế hiện lỗi dưới ô tên', async () => {
  const { user } = renderRoute('/provider/fleet', {
    signedInAs: 'provider',
    extra: backend(() => problemJson(409, 'SEAT_CLASS_NAME_TAKEN')),
  })
  const dialog = await open(user, 'Thêm hạng ghế')
  await user.type(dialog.getByLabelText('Tên hạng ghế'), 'vip')
  await user.click(dialog.getByRole('button', { name: 'Thêm hạng ghế' }))
  expect(await screen.findByText('Đã có hạng ghế cùng tên.')).toBeInTheDocument()
  expect(dialog.getByLabelText('Tên hạng ghế')).toHaveAttribute('aria-invalid', 'true')
})

it('tạo loại xe limousine', async () => {
  const { user, fetchMock } = renderRoute('/provider/fleet', {
    signedInAs: 'provider',
    extra: backend(() =>
      json({ vehicleTypeId: 'y', name: 'Limousine 11 chỗ', category: 'LIMOUSINE' }, 201),
    ),
  })
  const dialog = await open(user, 'Thêm loại xe')
  await user.type(dialog.getByLabelText('Tên loại xe'), 'Limousine 11 chỗ')
  await user.selectOptions(dialog.getByLabelText('Loại'), 'LIMOUSINE')
  await user.click(dialog.getByRole('button', { name: 'Thêm loại xe' }))
  await waitFor(() => expect(posts(fetchMock, '/providers/me/vehicle-types')).toHaveLength(1))
  expect(JSON.parse(String(posts(fetchMock, '/providers/me/vehicle-types')[0][1]?.body))).toEqual({
    name: 'Limousine 11 chỗ',
    category: 'LIMOUSINE',
  })
})

it('hai danh sách riêng, mỗi bên có nút thêm', async () => {
  renderRoute('/provider/fleet', { signedInAs: 'provider', extra: backend() })
  const classes = within(await screen.findByRole('region', { name: 'Hạng ghế' }))
  const types = within(screen.getByRole('region', { name: 'Loại xe' }))
  expect(await classes.findByRole('cell', { name: 'Wifi, Chăn' })).toBeInTheDocument()
  expect(classes.getByRole('button', { name: 'Thêm hạng ghế' })).toBeInTheDocument()
  expect(await types.findByRole('cell', { name: 'Limousine 9 chỗ' })).toBeInTheDocument()
  expect(types.getByRole('button', { name: 'Thêm loại xe' })).toBeInTheDocument()
})

it('mỗi danh sách trống báo riêng', async () => {
  renderRoute('/provider/fleet', {
    signedInAs: 'provider',
    extra: (url) => (url.includes('/providers/me/') ? json([]) : undefined),
  })
  expect(await screen.findByText('Không có hạng ghế')).toBeInTheDocument()
  expect(await screen.findByText('Không có loại xe')).toBeInTheDocument()
})

it('sửa hạng ghế mở pop-up có sẵn dữ liệu, lưu xong thì đóng', async () => {
  const { user, fetchMock } = renderRoute('/provider/fleet', {
    signedInAs: 'provider',
    extra: (url, init) => (init.method === 'PUT' ? json(seatClasses[1]) : backend()(url, init)),
  })
  await user.click(await screen.findByRole('button', { name: 'Sửa VIP' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Sửa hạng ghế' }))
  expect(dialog.getByLabelText('Tên hạng ghế')).toHaveValue('VIP')
  expect(dialog.getByLabelText('Tiện ích')).toHaveValue('Wifi, Chăn')
  await user.click(dialog.getByRole('button', { name: 'Lưu hạng ghế' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(
    callsTo(fetchMock, `/providers/me/seat-classes/${seatClasses[1].seatClassId}`),
  ).toHaveLength(1)
})
