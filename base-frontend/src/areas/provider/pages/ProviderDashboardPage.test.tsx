import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, problemJson } from '@/areas/provider/catalog/testData'
import type { ProviderOverview } from '@/areas/provider/overview/types'
import { renderRoute } from '@/test/render'

const overview: ProviderOverview = {
  providerId: '00000000-0000-0000-0000-00000000a001',
  name: 'Nhà xe Demo Bắc Nam',
  status: 'APPROVED',
  trips: { onSale: 56, saleClosed: 6, draft: 8 },
  routes: { active: 12, total: 14 },
  vehicles: { active: 13, total: 15 },
}

const render = (answer: () => Response) =>
  renderRoute('/provider', {
    signedInAs: 'provider',
    extra: (url) => (url.endsWith('/providers/me/overview') ? answer() : undefined),
  })

it('hiện tên nhà xe, trạng thái, người đại diện và số liệu', async () => {
  render(() => json(overview))
  expect(await screen.findByText('Nhà xe Demo Bắc Nam')).toBeInTheDocument()
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
  expect(screen.getByText(/Người đại diện/)).toHaveTextContent('Người đại diện: Nguyễn Văn An')
  expect(screen.getByText('trên 14 tuyến')).toBeInTheDocument()
  expect(screen.getByText('trên 15 xe')).toBeInTheDocument()
  const onSale = screen.getByRole('row', { name: /Đang bán/ })
  expect(within(onSale).getByText('56')).toBeInTheDocument()
  expect(within(onSale).getByText('80%')).toBeInTheDocument()
  expect(
    within(screen.getByRole('row', { name: /Dừng bán/ })).getByText('8,6%'),
  ).toBeInTheDocument()
})

it('tài khoản chưa thuộc nhà xe được duyệt thì báo lỗi', async () => {
  render(() => problemJson(403, 'PROVIDER_ACCESS_DENIED'))
  expect(await screen.findByText('Tài khoản chưa thuộc nhà xe đã được duyệt.')).toBeInTheDocument()
})
