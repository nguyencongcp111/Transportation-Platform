import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { fakeUser, stubAuthServer } from '@/test/authServer'
import { renderWithProviders } from '@/test/render'
import { AreaSwitcher, EmptyState, ErrorFallback, FullPageLoader, PageHeader } from './index'

it('PageHeader hiển thị tiêu đề cấp 1 và actions', () => {
  renderWithProviders(<PageHeader title="Tổng quan" actions={<button>Thêm</button>} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Thêm' })).toBeInTheDocument()
})

it('EmptyState hiển thị tiêu đề và mô tả', () => {
  renderWithProviders(<EmptyState title="Chưa có chuyến nào" description="Mô tả" />)
  expect(screen.getByText('Chưa có chuyến nào')).toBeInTheDocument()
  expect(screen.getByText('Mô tả')).toBeInTheDocument()
})

it('ErrorFallback có tiêu đề mặc định và gọi onRetry', async () => {
  const onRetry = vi.fn()
  const { user } = renderWithProviders(<ErrorFallback message="Lỗi mạng" onRetry={onRetry} />)
  expect(screen.getByText('Đã có lỗi xảy ra')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(onRetry).toHaveBeenCalledOnce()
})

it('ErrorFallback không có nút khi thiếu onRetry', () => {
  renderWithProviders(<ErrorFallback message="Lỗi" />)
  expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
})

it('FullPageLoader có nhãn truy cập', () => {
  renderWithProviders(<FullPageLoader />)
  expect(screen.getByLabelText('Đang tải')).toBeInTheDocument()
})

it('AreaSwitcher chỉ liệt kê khu vực của người dùng', async () => {
  stubAuthServer({ user: fakeUser(['customer', 'provider']) })
  const { user } = renderWithProviders(
    <MemoryRouter>
      <AreaSwitcher />
    </MemoryRouter>,
  )
  await user.click(await screen.findByRole('button', { name: 'Chuyển khu vực' }))
  // hidden: true – items are mounted but may still be in the menu's open transition.
  const items = await screen.findAllByRole('menuitem', { hidden: true })
  expect(items.map((item) => item.textContent)).toEqual(['Khách hàng', 'Nhà cung cấp'])
  expect(items.map((item) => item.getAttribute('href'))).toEqual(['/', '/provider'])
})

it('AreaSwitcher ẩn khi chỉ có một vai trò', async () => {
  stubAuthServer({ user: fakeUser(['customer']) })
  renderWithProviders(
    <MemoryRouter>
      <AreaSwitcher />
    </MemoryRouter>,
  )
  await new Promise((r) => setTimeout(r, 50))
  expect(screen.queryByRole('button', { name: 'Chuyển khu vực' })).not.toBeInTheDocument()
})
