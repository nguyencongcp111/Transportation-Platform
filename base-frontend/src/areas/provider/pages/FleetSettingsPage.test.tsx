import { screen, waitFor } from '@testing-library/react'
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
  await user.type(screen.getByLabelText('Tên hạng ghế'), 'Giường VIP')
  await user.type(screen.getByLabelText(/Tiện ích/), 'Wifi, Chăn,  ')
  await user.click(screen.getByRole('button', { name: 'Thêm hạng ghế' }))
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
  await user.type(await screen.findByLabelText('Tên hạng ghế'), 'vip')
  await user.click(screen.getByRole('button', { name: 'Thêm hạng ghế' }))
  expect(await screen.findByText('Đã có hạng ghế cùng tên.')).toBeInTheDocument()
  expect(screen.getByLabelText('Tên hạng ghế')).toHaveAttribute('aria-invalid', 'true')
})

it('tạo loại xe limousine', async () => {
  const { user, fetchMock } = renderRoute('/provider/fleet', {
    signedInAs: 'provider',
    extra: backend(() =>
      json({ vehicleTypeId: 'y', name: 'Limousine 11 chỗ', category: 'LIMOUSINE' }, 201),
    ),
  })
  await user.type(await screen.findByLabelText('Tên loại xe'), 'Limousine 11 chỗ')
  await user.selectOptions(screen.getByLabelText('Loại'), 'LIMOUSINE')
  await user.click(screen.getByRole('button', { name: 'Thêm loại xe' }))
  await waitFor(() => expect(posts(fetchMock, '/providers/me/vehicle-types')).toHaveLength(1))
  expect(JSON.parse(String(posts(fetchMock, '/providers/me/vehicle-types')[0][1]?.body))).toEqual({
    name: 'Limousine 11 chỗ',
    category: 'LIMOUSINE',
  })
})
