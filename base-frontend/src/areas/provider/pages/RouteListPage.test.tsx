import { screen, waitFor } from '@testing-library/react'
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
  expect(screen.getByText('Bến xe Mỹ Đình → Bến xe Ninh Bình')).toBeInTheDocument()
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
