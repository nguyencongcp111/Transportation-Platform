import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { fare, json, vehicleTypes } from '@/areas/admin/taxi/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (types = vehicleTypes, onPost?: Handler): Handler =>
  (url, init) => {
    if ((init.method ?? 'GET') === 'POST' && url.endsWith('/fare-rules')) return onPost?.(url, init)
    if (url.endsWith('/taxi/vehicle-types')) return json(types)
    if (url.endsWith('/fare-rules')) return json([fare(1)])
    return undefined
  }

it('hiện giá hiện hành của hai loại xe', async () => {
  renderRoute('/admin/taxi-fares', { signedInAs: 'admin', extra: backend() })
  const card4 = await screen.findByRole('region', { name: 'Taxi 4 chỗ' })
  expect(within(card4).getByText(/25\.000/)).toBeInTheDocument()
  const card7 = screen.getByRole('region', { name: 'Taxi 7 chỗ' })
  expect(within(card7).getByText(/14\.000/)).toBeInTheDocument()
})

it('thêm bảng giá mới gửi bốn giá trị số và cập nhật giá hiện hành', async () => {
  let types = vehicleTypes
  const { user, fetchMock } = renderRoute('/admin/taxi-fares', {
    signedInAs: 'admin',
    extra: (url, init) =>
      backend(types, () => {
        const created = fare(2, { minimumFare: 26000 })
        types = [{ ...vehicleTypes[0], currentFare: created }, vehicleTypes[1]]
        return json(created, 201)
      })(url, init),
  })
  const card4 = await screen.findByRole('region', { name: 'Taxi 4 chỗ' })
  await user.type(within(card4).getByLabelText(/Giá mở cửa/), '12000')
  await user.type(within(card4).getByLabelText(/Giá mỗi km/), '11000')
  await user.type(within(card4).getByLabelText(/Giá mỗi phút/), '500')
  await user.type(within(card4).getByLabelText(/Giá tối thiểu/), '26000')
  await user.click(within(card4).getByRole('button', { name: 'Thêm bảng giá mới' }))
  await waitFor(() =>
    expect(
      callsTo(fetchMock, '/taxi/vehicle-types/TAXI_4/fare-rules').some(
        ([, i]) => i?.method === 'POST',
      ),
    ).toBe(true),
  )
  const [, init] = callsTo(fetchMock, '/taxi/vehicle-types/TAXI_4/fare-rules').find(
    ([, i]) => i?.method === 'POST',
  )!
  expect(JSON.parse(String(init?.body))).toEqual({
    baseFare: 12000,
    pricePerKm: 11000,
    pricePerMinute: 500,
    minimumFare: 26000,
  })
  expect(await within(card4).findByText(/26\.000/)).toBeInTheDocument()
})

it('giá tối thiểu bằng 0 không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/admin/taxi-fares', {
    signedInAs: 'admin',
    extra: backend(),
  })
  const card4 = await screen.findByRole('region', { name: 'Taxi 4 chỗ' })
  await user.type(within(card4).getByLabelText(/Giá mở cửa/), '12000')
  await user.type(within(card4).getByLabelText(/Giá mỗi km/), '11000')
  await user.type(within(card4).getByLabelText(/Giá mỗi phút/), '500')
  await user.type(within(card4).getByLabelText(/Giá tối thiểu/), '0')
  await user.click(within(card4).getByRole('button', { name: 'Thêm bảng giá mới' }))
  expect(
    await within(card4).findByText('Giá tối thiểu từ 1 đến 10.000.000 đồng.'),
  ).toBeInTheDocument()
  expect(
    callsTo(fetchMock, '/taxi/vehicle-types/TAXI_4/fare-rules').filter(
      ([, i]) => i?.method === 'POST',
    ),
  ).toHaveLength(0)
})
