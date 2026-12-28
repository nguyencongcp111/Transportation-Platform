import { screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { savePendingSelection } from '@/areas/customer/booking/pendingSelection'
import { authResponse, callsTo, fakeUser, problem, type FakeHandler } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import type { Role } from '@/shared/auth'

afterEach(() => {
  vi.restoreAllMocks()
})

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
  await screen.findByRole('heading', { name: 'Bạn muốn đi đâu?' })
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

it('bỏ trống thì báo tại ô, không gọi máy chủ', async () => {
  const { user, fetchMock } = renderRoute('/login')
  await user.click(await screen.findByRole('button', { name: 'Đăng nhập' }))
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Vui lòng nhập email.')
  expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Vui lòng nhập mật khẩu.')
  expect(screen.getByLabelText('Email')).toHaveFocus()
  expect(callsTo(fetchMock, '/auth/login')).toHaveLength(0)
})

it('tới từ màn chọn ghế thì nói rõ giữ ghế nào', async () => {
  savePendingSelection('t1', ['a', 'b'], ['A05', 'A06'])
  renderRoute('/login?redirectTo=%2Ftrips%2Ft1%3Forigin%3Dx')
  expect(await screen.findByText('Đăng nhập để giữ ghế A05, A06.')).toBeInTheDocument()
})

it.each(['/login', '/login?redirectTo=%2Faccount', '/login?redirectTo=%2Ftrips%2Ft9'])(
  '%s: không có ghế thì ghi câu chung',
  async (path) => {
    renderRoute(path)
    expect(await screen.findByText('Đăng nhập để tiếp tục.')).toBeInTheDocument()
  },
)

it('trình duyệt chặn bộ nhớ vẫn mở được trang', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  renderRoute('/login?redirectTo=%2Ftrips%2Ft1')
  expect(await screen.findByText('Đăng nhập để tiếp tục.')).toBeInTheDocument()
})

it('có đường về tìm chuyến', async () => {
  renderRoute('/login')
  expect(await screen.findByRole('link', { name: 'Về tìm chuyến' })).toHaveAttribute('href', '/')
})

it('tab trình duyệt ghi tên trang', async () => {
  renderRoute('/login')
  await screen.findByRole('heading', { level: 1, name: 'Đăng nhập' })
  expect(document.title).toBe('Đăng nhập · Transportation Platform')
})
