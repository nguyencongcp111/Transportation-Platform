import { screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { fakeUser, stubAuthServer } from '@/test/authServer'
import { renderWithProviders } from '@/test/render'
import { IconBus } from '@tabler/icons-react'
import {
  AreaSwitcher,
  DonutChart,
  EmptyState,
  ErrorFallback,
  FullPageLoader,
  PageHeader,
  ScrollTable,
  StatCard,
} from './index'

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

it('EmptyState và ErrorFallback nhận cấp tiêu đề của trang', () => {
  renderWithProviders(
    <>
      <EmptyState title="Trống" titleOrder={2} />
      <EmptyState title="Trống thường" />
      <ErrorFallback title="Lỗi" message="Lỗi mạng" titleOrder={1} />
    </>,
  )
  expect(screen.getByRole('heading', { level: 2, name: 'Trống' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Trống thường' })).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Lỗi' })).toBeInTheDocument()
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

it('ScrollTable là vùng cuộn được bằng bàn phím', () => {
  renderWithProviders(
    <ScrollTable
      label="Danh sách xe"
      minWidth={600}
      columns={[{ label: 'Biển số' }, { label: 'Thao tác', hidden: true }]}
      footer={<button>Xem thêm</button>}
    >
      <tr>
        <td>29F-123.45</td>
        <td />
      </tr>
    </ScrollTable>,
  )
  const region = screen.getByRole('region', { name: 'Danh sách xe' })
  expect(region).toHaveAttribute('tabindex', '0')
  expect(within(region).getByRole('columnheader', { name: 'Biển số' })).toBeInTheDocument()
  expect(within(region).getByRole('columnheader', { name: 'Thao tác' })).toBeInTheDocument()
  expect(within(region).getByRole('button', { name: 'Xem thêm' })).toBeInTheDocument()
})

const donut = (values: number[]) => (
  <DonutChart
    title="Tỉ lệ chuyến xe theo trạng thái"
    unit="chuyến"
    statusLabel="Trạng thái"
    countLabel="Số chuyến"
    segments={['Đang bán', 'Dừng bán', 'Nháp'].map((label, i) => ({
      label,
      value: values[i],
      color: '#A8121C',
    }))}
  />
)

it('DonutChart có bảng số liệu đi kèm', () => {
  const { container } = renderWithProviders(donut([56, 6, 8]))
  const row = screen.getByRole('row', { name: /Đang bán/ })
  expect(within(row).getByText('56')).toBeInTheDocument()
  expect(within(row).getByText('80%')).toBeInTheDocument()
  expect(screen.getByText('70')).toBeInTheDocument()
  expect(container.querySelectorAll('circle[data-segment]')).toHaveLength(3)
})

it('DonutChart khi chưa có số liệu', () => {
  const { container } = renderWithProviders(donut([0, 0, 0]))
  expect(container.querySelectorAll('circle[data-segment]')).toHaveLength(0)
  expect(screen.getAllByText('0%')).toHaveLength(3)
})

it('StatCard hiện — khi không có số liệu', () => {
  renderWithProviders(
    <StatCard icon={IconBus} label="Xe hoạt động" value={null} note="trên 15 xe" />,
  )
  expect(screen.getByText('Xe hoạt động')).toBeInTheDocument()
  expect(screen.getByText('—')).toBeInTheDocument()
  expect(screen.queryByText('trên 15 xe')).not.toBeInTheDocument()
})
