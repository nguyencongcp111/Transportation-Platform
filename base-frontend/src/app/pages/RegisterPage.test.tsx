import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { savePendingSelection } from '@/areas/customer/booking/pendingSelection'
import { authResponse, callsTo, fakeUser, problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { asPhone } from '@/test/viewport'

async function fill(user: ReturnType<typeof renderRoute>['user'], confirm = 'Secret123') {
  await user.type(await screen.findByLabelText(/Họ và tên/), 'Nguyễn Văn An')
  await user.type(screen.getByLabelText(/^Email/), 'an@mail.com')
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'Secret123')
  await user.type(screen.getByLabelText(/Nhập lại mật khẩu/), confirm)
  await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
}

it('email trùng hiển thị dưới ô email', async () => {
  const { user } = renderRoute('/register', {
    extra: (url) =>
      url.endsWith('/auth/register') ? problem(409, 'EMAIL_ALREADY_EXISTS') : undefined,
  })
  await fill(user)
  const message = await screen.findByText('Email này đã được sử dụng.')
  expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true')
  expect(message).toBeInTheDocument()
})

it('mật khẩu nhập lại không khớp thì không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/register')
  await fill(user, 'Khac12345')
  expect(await screen.findByText('Mật khẩu nhập lại không khớp.')).toBeInTheDocument()
  expect(callsTo(fetchMock, '/auth/register')).toHaveLength(0)
})

it('đăng ký thành công thì vào trang chủ khách', async () => {
  const { user, router } = renderRoute('/register', {
    extra: (url) =>
      url.endsWith('/auth/register')
        ? new Response(JSON.stringify(authResponse(fakeUser(['customer']))), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          })
        : undefined,
  })
  await fill(user)
  await screen.findByRole('heading', { name: 'Bạn muốn đi đâu?' })
  expect(router.state.location.pathname).toBe('/')
})

it('mật khẩu quá 72 byte (chữ có dấu) thì báo lỗi, không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/register')
  await user.type(await screen.findByLabelText(/Họ và tên/), 'Nguyễn Văn An')
  await user.type(screen.getByLabelText(/^Email/), 'an@mail.com')
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'ậ'.repeat(25))
  await user.type(screen.getByLabelText(/Nhập lại mật khẩu/), 'ậ'.repeat(25))
  await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
  expect(
    await screen.findByText(
      'Mật khẩu quá dài (tối đa 72 ký tự không dấu; mỗi chữ có dấu tính 2–3 ký tự).',
    ),
  ).toBeInTheDocument()
  expect(callsTo(fetchMock, '/auth/register')).toHaveLength(0)
})

it('liên kết Đăng nhập giữ redirectTo', async () => {
  renderRoute('/register?redirectTo=%2Fadmin%2Ftaxi-fares')
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toHaveAttribute(
    'href',
    '/login?redirectTo=%2Fadmin%2Ftaxi-fares',
  )
})

it.each([
  ['/register', false],
  ['/login', true],
])('điện thoại ở %s: có tải ảnh %s', async (path, loads) => {
  asPhone()
  renderRoute(path)
  await screen.findByRole('heading', { level: 1 })
  expect(document.querySelector('img') !== null).toBe(loads)
})

it('tới từ màn chọn ghế thì đăng ký cũng nhắc ghế', async () => {
  savePendingSelection('t1', ['a'], ['A05'])
  renderRoute('/register?redirectTo=%2Ftrips%2Ft1')
  expect(await screen.findByText('Đăng ký để giữ ghế A05.')).toBeInTheDocument()
})
