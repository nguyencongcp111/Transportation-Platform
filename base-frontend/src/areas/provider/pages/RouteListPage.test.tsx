import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ROUTE_ID, json, route, routeSummary } from '@/areas/provider/catalog/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const backend = (url: string, init: RequestInit) => {
  if (url.endsWith('/routes')) return json([routeSummary()])
  if (url.endsWith(`/routes/${ROUTE_ID}/status`) && init.method === 'PUT')
    return json(route({ status: 'INACTIVE' }))
  return undefined
}

it('hiện danh sách tuyến của nhà xe', async () => {
  renderRoute('/provider/routes', { signedInAs: 'provider', extra: backend })
  expect(await screen.findByText('Hà Nội - Ninh Bình')).toBeInTheDocument()
  expect(screen.getByText('Bến xe Mỹ Đình')).toBeInTheDocument()
  expect(screen.getByText('Bến xe Ninh Bình')).toBeInTheDocument()
  expect(screen.getByText('Đang dùng')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Thêm tuyến' })).toHaveAttribute(
    'href',
    '/provider/routes/new',
  )
})

it('ngừng dùng gọi PUT status INACTIVE', async () => {
  const { user, fetchMock } = renderRoute('/provider/routes', {
    signedInAs: 'provider',
    extra: backend,
  })
  await user.click(await screen.findByRole('button', { name: 'Ngừng dùng' }))
  await waitFor(() => expect(callsTo(fetchMock, `/routes/${ROUTE_ID}/status`)).toHaveLength(1))
  const [, init] = callsTo(fetchMock, `/routes/${ROUTE_ID}/status`)[0]
  expect(JSON.parse(String(init?.body))).toEqual({ status: 'INACTIVE' })
})

it('danh sách hiện địa chỉ đầy đủ của điểm đầu và điểm cuối', async () => {
  renderRoute('/provider/routes', { signedInAs: 'provider', extra: backend })
  expect(await screen.findByText('P. Từ Liêm, Hà Nội')).toBeInTheDocument()
  expect(screen.getByText('P. Hoa Lư, Ninh Bình')).toBeInTheDocument()
})

it('danh sách trống báo Không có tuyến đường', async () => {
  renderRoute('/provider/routes', {
    signedInAs: 'provider',
    extra: (url) => (url.endsWith('/routes') ? json([]) : undefined),
  })
  expect(await screen.findByText('Không có tuyến đường')).toBeInTheDocument()
  expect(screen.getByText('Bấm “Thêm tuyến” để tạo tuyến đầu tiên.')).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

it('Thêm tuyến mở pop-up trên danh sách, Huỷ thì về danh sách', async () => {
  const { user, router } = renderRoute('/provider/routes', {
    signedInAs: 'provider',
    extra: backend,
  })
  await screen.findByText('Hà Nội - Ninh Bình')
  await user.click(screen.getByRole('link', { name: 'Thêm tuyến' }))
  const dialog = await screen.findByRole('dialog', { name: 'Thêm tuyến' })
  expect(router.state.location.pathname).toBe('/provider/routes/new')
  expect(screen.getByText('Hà Nội - Ninh Bình')).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(router.state.location.pathname).toBe('/provider/routes')
})

it('lưu tuyến xong pop-up đóng và danh sách có tên mới', async () => {
  let name = 'Hà Nội - Ninh Bình'
  const { user } = renderRoute(`/provider/routes/${ROUTE_ID}`, {
    signedInAs: 'provider',
    extra: (url, init) => {
      if (url.endsWith('/routes')) return json([routeSummary({ name })])
      if (!url.endsWith(`/routes/${ROUTE_ID}`)) return undefined
      if (init.method === 'PUT') name = JSON.parse(String(init.body)).name
      return json(route({ name }))
    },
  })
  const dialog = await screen.findByRole('dialog', { name: 'Sửa tuyến' })
  const input = await within(dialog).findByLabelText('Tên tuyến')
  await user.clear(input)
  await user.type(input, 'Tuyến đổi tên')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu tuyến' }))
  expect(await screen.findByRole('link', { name: 'Tuyến đổi tên' })).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})
