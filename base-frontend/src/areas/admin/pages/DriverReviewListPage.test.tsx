import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, page, summary } from '@/areas/admin/taxi/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const listing = (url: string) => (url.includes('/drivers?') ? json(page([summary()])) : undefined)

it('mặc định hiện hồ sơ chờ duyệt', async () => {
  const { fetchMock } = renderRoute('/admin/drivers', { signedInAs: 'admin', extra: listing })
  expect(await screen.findByText('Nguyễn Văn Tài')).toBeInTheDocument()
  expect(screen.getByText('30A-123.45')).toBeInTheDocument()
  expect(
    String(callsTo(fetchMock, '').find(([u]) => String(u).includes('/drivers?'))?.[0]),
  ).toContain('status=PENDING')
  expect(screen.getByRole('link', { name: /Nguyễn Văn Tài/ })).toHaveAttribute(
    'href',
    '/admin/drivers/00000000-0000-0000-0000-0000000000f1',
  )
})

it('đổi sang Bị từ chối gọi lại với status=REJECTED', async () => {
  const { user, fetchMock } = renderRoute('/admin/drivers', { signedInAs: 'admin', extra: listing })
  await screen.findByText('Nguyễn Văn Tài')
  await user.click(screen.getByRole('radio', { name: 'Bị từ chối' }))
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(
        ([u]) => String(u).includes('/drivers?') && String(u).includes('status=REJECTED'),
      ),
    ).toBe(true),
  )
})

it('customer vào /admin/drivers thì về trang chủ', async () => {
  renderRoute('/admin/drivers', { signedInAs: 'customer', extra: listing })
  expect(await screen.findByRole('heading', { name: 'Tìm chuyến xe' })).toBeInTheDocument()
})
