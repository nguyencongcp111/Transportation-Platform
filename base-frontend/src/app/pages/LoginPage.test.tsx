import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { authResponse, fakeUser, problem, type FakeHandler } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import type { Role } from '@/shared/auth'

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

const loginAs =
  (roles: Role[]): FakeHandler =>
  (url) =>
    url.endsWith('/auth/login') ? ok(authResponse(fakeUser(roles))) : undefined

async function submit(user: ReturnType<typeof renderRoute>['user']) {
  await user.type(await screen.findByLabelText(/Email/), 'an@mail.com')
  await user.type(screen.getByLabelText(/Mật khẩu/), 'Secret123')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

it('hiển thị lỗi sai email hoặc mật khẩu từ server', async () => {
  const { user } = renderRoute('/login', {
    extra: (url) => (url.endsWith('/auth/login') ? problem(401, 'INVALID_CREDENTIALS') : undefined),
  })
  await submit(user)
  expect(await screen.findByText('Email hoặc mật khẩu không đúng.')).toBeInTheDocument()
})

it('tài khoản bị khoá có thông báo riêng', async () => {
  const { user } = renderRoute('/login', {
    extra: (url) => (url.endsWith('/auth/login') ? problem(403, 'ACCOUNT_LOCKED') : undefined),
  })
  await submit(user)
  expect(
    await screen.findByText('Tài khoản đã bị khoá. Vui lòng liên hệ hỗ trợ.'),
  ).toBeInTheDocument()
})

it('đăng nhập xong về redirectTo an toàn', async () => {
  const { user, router } = renderRoute('/login?redirectTo=%2Fprovider', {
    extra: loginAs(['customer', 'provider']),
  })
  await submit(user)
  await screen.findByRole('heading', { name: 'Tổng quan' })
  expect(router.state.location.pathname).toBe('/provider')
})

it('bỏ qua redirectTo không an toàn', async () => {
  const { user, router } = renderRoute('/login?redirectTo=%2F%2Fevil.com', {
    extra: loginAs(['customer']),
  })
  await submit(user)
  await screen.findByRole('heading', { name: 'Tìm chuyến xe' })
  expect(router.state.location.pathname).toBe('/')
})

it('admin về trang chủ quản trị', async () => {
  const { user, router } = renderRoute('/login', { extra: loginAs(['customer', 'admin']) })
  await submit(user)
  await screen.findByRole('heading', { name: 'Tổng quan' })
  expect(router.state.location.pathname).toBe('/admin')
})

it('có liên kết sang trang đăng ký', async () => {
  renderRoute('/login')
  expect(await screen.findByRole('link', { name: 'Đăng ký' })).toHaveAttribute('href', '/register')
})
