import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { DRIVER_ID, detail, json, problemJson } from '@/areas/admin/taxi/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const PATH = `/admin/drivers/${DRIVER_ID}`

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (onPost: Handler): Handler =>
  (url, init) => {
    if ((init.method ?? 'GET') === 'POST' && url.includes('/drivers/')) return onPost(url, init)
    if (url.endsWith(`/drivers/${DRIVER_ID}`)) return json(detail())
    return undefined
  }

it('duyệt hồ sơ gọi approve và hiện Đã duyệt', async () => {
  const { user, fetchMock } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => json(detail({ status: 'APPROVED', reviewedAt: '2026-12-16T03:00:00Z' }))),
  })
  expect(await screen.findByText('GPLX-0001')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Duyệt' }))
  expect(await screen.findByText('Đã duyệt')).toBeInTheDocument()
  expect(callsTo(fetchMock, `/drivers/${DRIVER_ID}/approve`)).toHaveLength(1)
  const [, approveInit] = callsTo(fetchMock, `/drivers/${DRIVER_ID}/approve`)[0]
  // the approval names the version the admin is looking at
  expect(JSON.parse(String(approveInit?.body))).toEqual({ expectedVersion: 3 })
  expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument()
})

it('từ chối cần lý do, gửi đúng lý do', async () => {
  const { user, fetchMock } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => json(detail({ status: 'REJECTED', rejectionReason: 'Ảnh giấy phép mờ' }))),
  })
  await screen.findByText('GPLX-0001')
  await user.click(screen.getByRole('button', { name: 'Từ chối' }))
  await user.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
  expect(await screen.findByText('Vui lòng nhập lý do từ chối.')).toBeInTheDocument()
  expect(callsTo(fetchMock, `/drivers/${DRIVER_ID}/reject`)).toHaveLength(0)
  await user.type(screen.getByLabelText(/Lý do từ chối/), 'Ảnh giấy phép mờ')
  await user.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))
  await waitFor(() => expect(callsTo(fetchMock, `/drivers/${DRIVER_ID}/reject`)).toHaveLength(1))
  const [, init] = callsTo(fetchMock, `/drivers/${DRIVER_ID}/reject`)[0]
  expect(JSON.parse(String(init?.body))).toEqual({ reason: 'Ảnh giấy phép mờ', expectedVersion: 3 })
  expect(await screen.findByText('Bị từ chối')).toBeInTheDocument()
})

it('hồ sơ đã được xử lý hiện thông báo 409', async () => {
  const { user } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => problemJson(409, 'DRIVER_NOT_PENDING')),
  })
  await screen.findByText('GPLX-0001')
  await user.click(screen.getByRole('button', { name: 'Duyệt' }))
  expect(await screen.findByText('Hồ sơ đã được xử lý bởi người khác.')).toBeInTheDocument()
})

it('tài xế vừa sửa hồ sơ thì báo xem lại và tải hồ sơ mới', async () => {
  const { user, fetchMock } = renderRoute(PATH, {
    signedInAs: 'admin',
    extra: backend(() => problemJson(409, 'DRIVER_PROFILE_CHANGED')),
  })
  await screen.findByText('GPLX-0001')
  await user.click(screen.getByRole('button', { name: 'Duyệt' }))
  expect(
    await screen.findByText('Tài xế vừa sửa hồ sơ. Vui lòng xem lại trước khi duyệt.'),
  ).toBeInTheDocument()
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.filter(
        ([u, i]) => String(u).endsWith(`/drivers/${DRIVER_ID}`) && (i?.method ?? 'GET') === 'GET',
      ).length,
    ).toBeGreaterThan(1),
  )
})
