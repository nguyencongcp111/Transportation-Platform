import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { SeatSelectionBar } from './SeatSelectionBar'
import { seatMap } from './testData'

const next = { label: 'Tiếp tục', disabled: false, loading: false, onClick: () => {} }
const show = (secondsLeft: number | null, passengers: number | null = null) =>
  renderWithProviders(
    <SeatSelectionBar
      seats={seatMap().seats}
      selected={['seat-A01', 'seat-B01']}
      passengers={passengers}
      secondsLeft={secondsLeft}
      next={next}
    />,
  )

it('dưới 1 phút thì đổi câu', () => {
  const { unmount } = show(42)
  expect(screen.getByRole('timer')).toHaveTextContent('Sắp hết giờ, còn 00:42')
  expect(screen.getByRole('timer')).toHaveAttribute('data-urgent')
  unmount()
  show(60)
  expect(screen.getByRole('timer')).toHaveTextContent('Đang giữ ghế, còn 01:00')
  expect(screen.getByRole('timer')).not.toHaveAttribute('data-urgent')
})

it('ghi số ghế trên số khách, mã ghế và tổng tiền; chưa giữ thì không có đồng hồ', () => {
  show(null, 2)
  expect(screen.getByText('2/2 ghế')).toBeInTheDocument()
  expect(screen.getByText('A01, B01')).toBeInTheDocument()
  expect(screen.getByText(/470\.000/)).toBeInTheDocument()
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()
})
