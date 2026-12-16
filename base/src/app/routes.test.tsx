import { screen } from '@testing-library/react'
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
