import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { callsTo, fakeUser, problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

it('cập nhật số điện thoại', async () => {
  const { user } = renderRoute('/account', {
    signedInAs: 'customer',
    extra: (url, init) =>
      url.endsWith('/users/me') && init.method === 'PATCH'
        ? ok({ ...fakeUser(['customer']), phone: '0900000001' })
        : undefined,
  })
  const phone = await screen.findByLabelText(/Số điện thoại/)
  await user.type(phone, '0900000001')
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(await screen.findByText('Đã lưu hồ sơ.')).toBeInTheDocument()
  expect(screen.getByLabelText(/Số điện thoại/)).toHaveValue('0900000001')
})

it('số điện thoại trùng hiển thị dưới ô', async () => {
  const { user } = renderRoute('/account', {
    signedInAs: 'customer',
    extra: (url, init) =>
      url.endsWith('/users/me') && init.method === 'PATCH'
        ? problem(409, 'PHONE_ALREADY_EXISTS')
        : undefined,
  })
  await user.type(await screen.findByLabelText(/Số điện thoại/), '0900000001')
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(await screen.findByText('Số điện thoại này đã được sử dụng.')).toBeInTheDocument()
})

it('đổi mật khẩu sai mật khẩu hiện tại', async () => {
  const { user } = renderRoute('/account', {
    signedInAs: 'customer',
    extra: (url) =>
      url.endsWith('/users/me/password') ? problem(422, 'INVALID_CURRENT_PASSWORD') : undefined,
  })
  await user.type(await screen.findByLabelText(/Mật khẩu hiện tại/), 'Wrong1234')
  await user.type(screen.getByLabelText(/^Mật khẩu mới/), 'NewSecret456')
  await user.type(screen.getByLabelText(/Nhập lại mật khẩu mới/), 'NewSecret456')
  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  expect(await screen.findByText('Mật khẩu hiện tại không đúng.')).toBeInTheDocument()
})

it('đăng xuất về trang đăng nhập', async () => {
  const { user, router } = renderRoute('/account', { signedInAs: 'customer' })
  await user.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  await screen.findByRole('heading', { name: 'Đăng nhập' })
  expect(router.state.location.pathname).toBe('/login')
})

it('mật khẩu mới quá 72 byte (chữ có dấu) thì báo lỗi, không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/account', { signedInAs: 'customer' })
  await user.type(await screen.findByLabelText(/Mật khẩu hiện tại/), 'Secret123')
  await user.type(screen.getByLabelText(/^Mật khẩu mới/), 'ậ'.repeat(25))
  await user.type(screen.getByLabelText(/Nhập lại mật khẩu mới/), 'ậ'.repeat(25))
  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  expect(
    await screen.findByText(
      'Mật khẩu quá dài (tối đa 72 ký tự không dấu; mỗi chữ có dấu tính 2–3 ký tự).',
    ),
  ).toBeInTheDocument()
  expect(callsTo(fetchMock, '/users/me/password')).toHaveLength(0)
})

it('đăng ký làm tài xế rồi vào khu vực Tài xế', async () => {
  const { user, router, fetchMock } = renderRoute('/account', {
    signedInAs: 'customer',
    // ride-service answers this code until the driver submits a profile
    extra: (url) =>
      url.endsWith('/drivers/me') ? problem(404, 'DRIVER_PROFILE_NOT_FOUND') : undefined,
  })
  await user.click(await screen.findByRole('button', { name: 'Đăng ký làm tài xế' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/driver'))
  expect(await screen.findByText('Bạn chưa nộp hồ sơ')).toBeInTheDocument()
  expect(callsTo(fetchMock, '/users/me/driver-registration')).toHaveLength(1)
})

it('đã là tài xế thì có nút vào khu vực Tài xế', async () => {
  renderRoute('/account', { signedInAs: ['customer', 'driver'] })
  expect(await screen.findByRole('link', { name: 'Vào khu vực Tài xế' })).toHaveAttribute(
    'href',
    '/driver',
  )
  expect(screen.queryByRole('button', { name: 'Đăng ký làm tài xế' })).not.toBeInTheDocument()
})

it('khách có link đăng ký nhà xe', async () => {
  renderRoute('/account', { signedInAs: 'customer' })
  expect(await screen.findByRole('link', { name: 'Đăng ký nhà xe' })).toHaveAttribute(
    'href',
    '/provider-application',
  )
})

it('đã là nhà xe thì có nút vào khu vực Nhà xe', async () => {
  renderRoute('/account', { signedInAs: ['customer', 'provider'] })
  expect(await screen.findByRole('link', { name: 'Vào khu vực Nhà xe' })).toHaveAttribute(
    'href',
    '/provider',
  )
  expect(screen.queryByRole('link', { name: 'Đăng ký nhà xe' })).not.toBeInTheDocument()
})

it('chỉ Lưu thay đổi là nút đỏ đặc', async () => {
  renderRoute('/account', { signedInAs: 'customer' })
  await screen.findByRole('button', { name: 'Lưu thay đổi' })
  const filled = [...screen.getByRole('main').querySelectorAll('[data-variant="filled"]')]
  expect(filled.map((button) => button.textContent)).toEqual(['Lưu thay đổi'])
})

it('thứ tự tiêu đề đúng bậc', async () => {
  renderRoute('/account', { signedInAs: 'customer' })
  await screen.findByRole('button', { name: 'Lưu thay đổi' })
  const names = (level: number) =>
    screen.getAllByRole('heading', { level }).map((heading) => heading.textContent)
  expect(names(1)).toEqual(['Tài khoản'])
  expect(names(2)).toEqual(['Hồ sơ', 'Đổi mật khẩu', 'Hợp tác với chúng tôi'])
  expect(names(3)).toEqual(['Tài xế', 'Nhà xe'])
})
