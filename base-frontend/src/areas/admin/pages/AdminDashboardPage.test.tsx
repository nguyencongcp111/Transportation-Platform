import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { problem, type FakeHandler } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const COUNTS: Record<string, number> = {
  '/users?status=ACTIVE': 1248,
  '/users?': 1263,
  '/providers?status=APPROVED': 24,
  '/providers?status=PENDING': 5,
  '/providers?status=SUSPENDED': 3,
  '/drivers?status=APPROVED': 86,
  '/drivers?': 92,
}

const backend =
  (down?: string): FakeHandler =>
  (url) => {
    if (down && url.includes(down)) return problem(404, 'NOT_FOUND')
    const match = Object.entries(COUNTS).find(([path]) => url.includes(path))
    return match
      ? new Response(JSON.stringify({ content: [], totalElements: match[1] }), {
          headers: { 'Content-Type': 'application/json' },
        })
      : undefined
  }

const row = (name: RegExp) => within(screen.getByRole('row', { name }))

it('hiện bốn số liệu và donut nhà xe', async () => {
  renderRoute('/admin', { signedInAs: 'admin', extra: backend() })
  expect(await screen.findByText('1.248')).toBeInTheDocument()
  expect(screen.getByText('trên 1.263 tài khoản')).toBeInTheDocument()
  expect(await screen.findByText('trên 32 nhà xe')).toBeInTheDocument()
  expect(await screen.findByText('trên 92 tài xế')).toBeInTheDocument()
  expect(screen.getByText('86')).toBeInTheDocument()
  expect(row(/Đang hoạt động/).getByText('75%')).toBeInTheDocument()
  expect(row(/Chờ duyệt/).getByText('15,6%')).toBeInTheDocument()
  expect(row(/Dừng hoạt động/).getByText('9,4%')).toBeInTheDocument()
})

it('ride-service lỗi thì các số liệu khác vẫn hiện', async () => {
  renderRoute('/admin', { signedInAs: 'admin', extra: backend('/drivers') })
  expect(await screen.findByText('—')).toBeInTheDocument()
  expect(await screen.findByText('1.248')).toBeInTheDocument()
  expect(await screen.findByText('trên 32 nhà xe')).toBeInTheDocument()
  expect(screen.queryByText(/^trên .* tài xế$/)).not.toBeInTheDocument()
})

it('không đếm được nhà xe thì biểu đồ báo lỗi và cho thử lại', async () => {
  renderRoute('/admin', { signedInAs: 'admin', extra: backend('/providers') })
  expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  expect(await screen.findByText('1.248')).toBeInTheDocument()
  expect(screen.queryByRole('row')).not.toBeInTheDocument()
})
