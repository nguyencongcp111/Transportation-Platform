import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'

it('trang chủ Customer công khai', async () => {
  renderRoute('/')
  expect(await screen.findByRole('heading', { name: 'Bạn muốn đi đâu?' })).toBeInTheDocument()
})

it('route lạ → 404', async () => {
  renderRoute('/khong-ton-tai')
  expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument()
})

it('trang đăng nhập có form email và mật khẩu', async () => {
  renderRoute('/login')
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(screen.getByLabelText(/Email/)).toBeInTheDocument()
  expect(screen.getByLabelText(/Mật khẩu/)).toBeInTheDocument()
})

it.each([
  ['/provider', 'provider', 'Nhà cung cấp'],
  ['/admin', 'admin', 'Quản trị viên'],
  ['/support', 'supporter', 'Nhân viên hỗ trợ'],
] as const)('%s hiển thị dashboard cho vai trò %s', async (path, role, title) => {
  renderRoute(path, { signedInAs: role })
  expect(await screen.findByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
  expect(within(screen.getByRole('banner')).getByText(title)).toBeInTheDocument()
})

it('dashboard chưa đăng nhập → login', async () => {
  renderRoute('/admin')
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
})

it('dashboard sai vai trò → về khu vực của mình', async () => {
  renderRoute('/admin/users', { signedInAs: 'provider' })
  expect(await screen.findByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
  expect(within(screen.getByRole('banner')).getByText('Nhà cung cấp')).toBeInTheDocument()
})

it('đăng xuất về login', async () => {
  const { user } = renderRoute('/provider', { signedInAs: 'provider' })
  await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
  await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
})

it('/driver cho tài xế', async () => {
  renderRoute('/driver', {
    signedInAs: 'driver',
    extra: (url) =>
      url.endsWith('/drivers/me') ? problem(404, 'DRIVER_PROFILE_NOT_FOUND') : undefined,
  })
  expect(await screen.findByText('Bạn chưa nộp hồ sơ')).toBeInTheDocument()
  expect(screen.getByText('Tài xế')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Hồ sơ & xe' })).toHaveAttribute(
    'href',
    '/driver/profile',
  )
})

it('khách vào /driver → về trang chủ', async () => {
  renderRoute('/driver', { signedInAs: 'customer' })
  expect(await screen.findByRole('heading', { name: 'Bạn muốn đi đâu?' })).toBeInTheDocument()
})
