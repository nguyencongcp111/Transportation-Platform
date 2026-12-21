import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, page, providerSummary } from '@/areas/admin/providers/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const listing = (url: string) =>
  url.includes('/providers?') ? json(page([providerSummary()])) : undefined

it('mặc định hiện hồ sơ nhà xe chờ duyệt', async () => {
  const { fetchMock } = renderRoute('/admin/providers', { signedInAs: 'admin', extra: listing })
  expect(await screen.findByText('Nhà xe Hoàng Long')).toBeInTheDocument()
  expect(screen.getByText('0101234567')).toBeInTheDocument()
  expect(
    String(callsTo(fetchMock, '').find(([u]) => String(u).includes('/providers?'))?.[0]),
  ).toContain('status=PENDING')
  expect(screen.getByRole('link', { name: /Nhà xe Hoàng Long/ })).toHaveAttribute(
    'href',
    '/admin/providers/00000000-0000-0000-0000-00000000e001',
  )
})

it('đổi sang Đã duyệt gọi lại với status=APPROVED', async () => {
  const { user, fetchMock } = renderRoute('/admin/providers', {
    signedInAs: 'admin',
    extra: listing,
  })
  await screen.findByText('Nhà xe Hoàng Long')
  await user.click(screen.getByRole('radio', { name: 'Đã duyệt' }))
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(
        ([u]) => String(u).includes('/providers?') && String(u).includes('status=APPROVED'),
      ),
    ).toBe(true),
  )
})

it('menu Admin có mục Duyệt nhà xe', async () => {
  renderRoute('/admin', { signedInAs: 'admin', extra: listing })
  expect(await screen.findByRole('link', { name: 'Duyệt nhà xe' })).toHaveAttribute(
    'href',
    '/admin/providers',
  )
})
