import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { fare, json, problemJson, vehicleTypes } from '@/areas/admin/taxi/testData'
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

const history = [
  fare(1, { baseFare: 11500, effectiveFrom: '2026-01-01T00:00:00Z' }),
  fare(2, { effectiveFrom: '2026-06-01T00:00:00Z' }),
]
/** Taxi 4 is on its second version, Taxi 7 on its first. */
const twoVersions: Handler = (url, init) => {
  if (url.endsWith('/taxi/vehicle-types'))
    return json([{ ...vehicleTypes[0], currentFare: history[1] }, vehicleTypes[1]])
  if (url.endsWith('/TAXI_4/fare-rules')) return json(history)
  return backend()(url, init)
}

const posts = (fetchMock: ReturnType<typeof renderRoute>['fetchMock'], code: string) =>
  callsTo(fetchMock, `/taxi/vehicle-types/${code}/fare-rules`).filter(
    ([, init]) => init?.method === 'POST',
  )

async function openForm(user: ReturnType<typeof renderRoute>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Thêm bảng giá mới' }))
  return within(await screen.findByRole('dialog', { name: 'Thêm bảng giá mới' }))
}

async function fill(
  user: ReturnType<typeof renderRoute>['user'],
  form: ReturnType<typeof within>,
  minimumFare: string,
) {
  await user.type(form.getByLabelText(/Giá mở cửa/), '12.000')
  await user.type(form.getByLabelText(/Giá mỗi km/), '11000')
  await user.type(form.getByLabelText(/Giá mỗi phút/), '500')
  await user.type(form.getByLabelText(/Giá tối thiểu/), minimumFare)
  await user.click(form.getByRole('button', { name: 'Thêm bảng giá mới' }))
}

const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent?.replace(/\s/g, ' '))

it('bảng giá gộp hai loại xe, mới nhất trước, giá hiện hành ghi Đang áp dụng', async () => {
  renderRoute('/admin/taxi-fares', { signedInAs: 'admin', extra: twoVersions })
  await screen.findByRole('table')
  const rows = screen.getAllByRole('row').slice(1).map(cells)
  expect(rows.map((r) => [r[0], r[1], r.at(-1)])).toEqual([
    ['Taxi 4 chỗ', '2', 'Đang áp dụng'],
    ['Taxi 4 chỗ', '1', 'Đã thay thế'],
    ['Taxi 7 chỗ', '1', 'Đang áp dụng'],
  ])
  expect(rows[1][2]).toBe('11.500 ₫')
  expect(rows[0][6]).toBe('01/06/2026')
})

it('form chỉ hiện sau khi bấm Thêm bảng giá mới', async () => {
  const { user } = renderRoute('/admin/taxi-fares', { signedInAs: 'admin', extra: backend() })
  await screen.findByRole('table')
  expect(screen.queryByLabelText(/Giá mở cửa/)).not.toBeInTheDocument()
  const form = await openForm(user)
  expect(form.getByLabelText(/Giá mở cửa/)).toBeInTheDocument()
  await user.click(form.getByRole('button', { name: 'Huỷ' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('thêm bảng giá mới gửi bốn giá trị số và cập nhật danh sách', async () => {
  let rules = [fare(1)]
  const { user, fetchMock } = renderRoute('/admin/taxi-fares', {
    signedInAs: 'admin',
    extra: (url, init) => {
      if (url.endsWith('/TAXI_7/fare-rules')) {
        if (init.method !== 'POST') return json(rules)
        rules = [...rules, fare(2, { minimumFare: 26000, effectiveFrom: '2026-07-01T00:00:00Z' })]
        return json(rules[1], 201)
      }
      return backend([vehicleTypes[0], { ...vehicleTypes[1], currentFare: rules.at(-1)! }])(
        url,
        init,
      )
    },
  })
  const form = await openForm(user)
  await user.selectOptions(form.getByLabelText('Loại xe'), 'Taxi 7 chỗ')
  await fill(user, form, '26000')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(posts(fetchMock, 'TAXI_4')).toHaveLength(0)
  expect(JSON.parse(String(posts(fetchMock, 'TAXI_7')[0][1]?.body))).toEqual({
    baseFare: 12000,
    pricePerKm: 11000,
    pricePerMinute: 500,
    minimumFare: 26000,
  })
  const newest = cells(screen.getAllByRole('row')[1])
  expect([newest[0], newest[1], newest[5], newest.at(-1)]).toEqual([
    'Taxi 7 chỗ',
    '2',
    '26.000 ₫',
    'Đang áp dụng',
  ])
})

it('giá tối thiểu bằng 0 không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/admin/taxi-fares', {
    signedInAs: 'admin',
    extra: backend(),
  })
  const form = await openForm(user)
  await fill(user, form, '0')
  expect(await form.findByText('Giá tối thiểu từ 1 đến 10.000.000 đồng.')).toBeInTheDocument()
  expect(posts(fetchMock, 'TAXI_4')).toHaveLength(0)
})

it('không tải được lịch sử của một loại xe thì báo lỗi và cho thử lại', async () => {
  let down = true
  const { user } = renderRoute('/admin/taxi-fares', {
    signedInAs: 'admin',
    extra: (url, init) =>
      down && url.endsWith('/TAXI_7/fare-rules')
        ? problemJson(400, 'BAD_REQUEST')
        : backend()(url, init),
  })
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  down = false
  await user.click(retry)
  expect(await screen.findByRole('cell', { name: 'Taxi 7 chỗ' })).toBeInTheDocument()
})
