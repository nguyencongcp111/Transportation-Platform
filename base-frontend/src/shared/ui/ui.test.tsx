import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { EmptyState, ErrorFallback, FullPageLoader, PageHeader } from './index'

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
