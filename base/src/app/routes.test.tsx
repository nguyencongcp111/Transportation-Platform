import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { roleLabel, ROLES } from '@/shared/auth'
import { renderRoute } from '@/test/render'

it('trang chủ Customer công khai', async () => {
  renderRoute('/')
  expect(await screen.findByRole('heading', { name: 'Trang chủ' })).toBeInTheDocument()
})

it('route lạ → 404', async () => {
  renderRoute('/khong-ton-tai')
  expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument()
})

it('login có nút cho cả 5 vai trò và cảnh báo giả lập', async () => {
  renderRoute('/login')
  expect(
    await screen.findByText('Chỉ dùng cho phát triển và kiểm thử. Đây không phải cơ chế bảo mật.'),
  ).toBeInTheDocument()
  for (const role of ROLES) {
    expect(await screen.findByRole('button', { name: roleLabel[role] })).toBeInTheDocument()
  }
})

it('đăng nhập rồi quay về redirectTo', async () => {
  const { user } = renderRoute('/login?redirectTo=%2Faccount')
  await user.click(await screen.findByRole('button', { name: 'Khách hàng' }))
  expect(await screen.findByRole('heading', { name: 'Tài khoản' })).toBeInTheDocument()
  expect(screen.getByText('Khách hàng (demo)')).toBeInTheDocument()
})

it('redirectTo ra ngoài bị bỏ qua', async () => {
  const { user } = renderRoute('/login?redirectTo=%2F%2Fevil.com')
  await user.click(await screen.findByRole('button', { name: 'Khách hàng' }))
  expect(await screen.findByRole('heading', { name: 'Trang chủ' })).toBeInTheDocument()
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
  expect(await screen.findByText('Đăng nhập (giả lập)')).toBeInTheDocument()
})

it('dashboard sai vai trò → 403', async () => {
  renderRoute('/admin', { signedInAs: 'provider' })
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})

it('đăng xuất về login', async () => {
  const { user } = renderRoute('/provider', { signedInAs: 'provider' })
  await user.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByText('Đăng nhập (giả lập)')).toBeInTheDocument()
})

it('/driver cho tài xế', async () => {
  renderRoute('/driver', { signedInAs: 'driver' })
  expect(await screen.findByText('Chưa có chuyến nào')).toBeInTheDocument()
  expect(screen.getByText('Tài xế')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sẵn sàng nhận chuyến (sắp có)' })).toBeDisabled()
})

it('/driver sai vai trò → 403', async () => {
  renderRoute('/driver', { signedInAs: 'customer' })
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})
