import { screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { asPhone } from '@/test/viewport'
import { trip } from './testData'
import { TripComparison } from './TripComparison'

const trips = [
  trip(),
  trip({
    tripId: '22222222-2222-2222-2222-222222222222',
    providerName: 'Limousine Hà Thành',
    vehicleTypeName: 'Limousine 9 chỗ',
    departureTime: '2026-12-17T02:00:00Z',
    durationMinutes: 120,
    priceFrom: 320000,
  }),
]

function setup(chosen = trips) {
  const onRemove = vi.fn()
  const view = renderWithProviders(
    <MemoryRouter>
      <TripComparison trips={chosen} passengers={2} onRemove={onRemove} onClear={() => {}} />
    </MemoryRouter>,
  )
  const openDialog = async () => {
    await view.user.click(screen.getByRole('button', { name: 'So sánh' }))
    return screen.findByRole('dialog', { name: 'So sánh chuyến' })
  }
  return { ...view, onRemove, openDialog }
}

it('thanh so sánh ghi tên và giờ các chuyến', () => {
  setup()
  expect(screen.getByText('Đã chọn 2 chuyến')).toBeInTheDocument()
  expect(
    screen.getByText('Nhà xe Demo Bắc Nam 08:00, Limousine Hà Thành 09:00'),
  ).toBeInTheDocument()
})

it('mới chọn một chuyến thì nói cần chọn thêm', () => {
  setup(trips.slice(0, 1))
  expect(screen.getByRole('button', { name: 'So sánh' })).toBeDisabled()
  expect(screen.getByText('Chọn thêm 1 chuyến nữa để so sánh.')).toBeInTheDocument()
})

it('máy tính: nhãn ở đầu mỗi hàng, giờ đi đứng đầu', async () => {
  const { openDialog } = setup()
  const dialog = within(await openDialog())
  expect(dialog.getAllByRole('rowheader').map((th) => th.textContent)).toEqual([
    'Giờ đi, giờ đến',
    'Thời gian đi',
    'Giá từ',
    'Loại xe',
    'Hạng ghế',
    'Tiện ích',
    'Ghế trống',
  ])
  expect(dialog.getByRole('cell', { name: '08:00 – 10:30' })).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Đóng' })).toBeInTheDocument()
})

it('điện thoại: hộp thoại toàn màn hình, nhãn nằm trên từng hàng', async () => {
  asPhone()
  const { openDialog } = setup()
  const element = await openDialog()
  expect(element).toHaveAttribute('data-full-screen', 'true')
  const label = within(element).getByRole('row', { name: 'Giá từ' })
  const values = within(label.nextElementSibling as HTMLElement).getAllByRole('cell')
  expect(values).toHaveLength(2)
  expect(values[0]).toHaveTextContent('180.000')
  expect(values[1]).toHaveTextContent('320.000')
})

it('điện thoại: vẫn bỏ được từng chuyến và đặt vé', async () => {
  asPhone()
  const { user, onRemove, openDialog } = setup()
  const dialog = within(await openDialog())
  expect(dialog.getByRole('link', { name: 'Đặt vé Limousine Hà Thành 09:00' })).toHaveAttribute(
    'href',
    expect.stringContaining('passengers=2'),
  )
  await user.click(dialog.getByRole('button', { name: 'Bỏ Limousine Hà Thành 09:00' }))
  expect(onRemove).toHaveBeenCalledWith('22222222-2222-2222-2222-222222222222')
})
