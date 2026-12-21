import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PROVIDER_ID, json, problemJson, providerDetail } from '@/areas/admin/providers/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const PATH = `/admin/providers/${PROVIDER_ID}`

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (onPost: Handler): Handler =>
  (url, init) => {
    if ((init.method ?? 'GET') === 'POST' && url.includes('/providers/')) return onPost(url, init)
    if (url.endsWith(`/providers/${PROVIDER_ID}`)) return json(providerDetail())
    return undefined
  }

it('duyệt gửi đúng version đang xem và hiện Đã duyệt', async () => {
  const { user, fetchMock } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => json(providerDetail({ status: 'APPROVED', version: 3 }))),
  })
  expect(await screen.findByText(/0101234567/)).toBeInTheDocument()
  expect(screen.getByText(/Số 1 Giải Phóng, Hà Nội/)).toBeInTheDocument()
  expect(screen.getByText(/lienhe@hoanglong.vn/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Duyệt' }))
  expect(await screen.findByText('Đã duyệt')).toBeInTheDocument()
  const [, init] = callsTo(fetchMock, `/providers/${PROVIDER_ID}/approve`)[0]
  expect(JSON.parse(String(init?.body))).toEqual({ expectedVersion: 2 })
})

it('từ chối cần lý do, gửi đúng lý do và version', async () => {
  const { user, fetchMock } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() =>
      json(providerDetail({ status: 'REJECTED', rejectionReason: 'Thiếu giấy phép' })),
    ),
  })
  await screen.findByText(/0101234567/)
  await user.click(screen.getByRole('button', { name: 'Từ chối' }))
  await user.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
  expect(await screen.findByText('Vui lòng nhập lý do từ chối.')).toBeInTheDocument()
  expect(callsTo(fetchMock, `/providers/${PROVIDER_ID}/reject`)).toHaveLength(0)
  await user.type(screen.getByLabelText(/Lý do từ chối/), 'Thiếu giấy phép')
  await user.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
  await waitFor(() =>
    expect(callsTo(fetchMock, `/providers/${PROVIDER_ID}/reject`)).toHaveLength(1),
  )
  const [, init] = callsTo(fetchMock, `/providers/${PROVIDER_ID}/reject`)[0]
  expect(JSON.parse(String(init?.body))).toEqual({
    reason: 'Thiếu giấy phép',
    expectedVersion: 2,
  })
  expect(await screen.findByText('Bị từ chối')).toBeInTheDocument()
})

it('hồ sơ vừa được sửa thì báo và tải lại', async () => {
  const { user, fetchMock } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => problemJson(409, 'PROVIDER_APPLICATION_CHANGED')),
  })
  await screen.findByText(/0101234567/)
  const loadsBefore = callsTo(fetchMock, `/providers/${PROVIDER_ID}`).length
  await user.click(screen.getByRole('button', { name: 'Duyệt' }))
  expect(
    await screen.findByText('Nhà xe vừa sửa hồ sơ. Vui lòng xem lại trước khi duyệt.'),
  ).toBeInTheDocument()
  await waitFor(() =>
    expect(callsTo(fetchMock, `/providers/${PROVIDER_ID}`).length).toBeGreaterThan(loadsBefore),
  )
})

it('identity lỗi thì báo thử lại, nút Duyệt vẫn dùng được', async () => {
  const { user } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => problemJson(503, 'IDENTITY_UNAVAILABLE')),
  })
  await screen.findByText(/0101234567/)
  await user.click(screen.getByRole('button', { name: 'Duyệt' }))
  expect(
    await screen.findByText('Chưa cấp được quyền nhà xe, vui lòng thử lại.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Duyệt' })).toBeEnabled()
})
