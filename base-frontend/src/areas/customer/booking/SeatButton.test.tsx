import { screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { SeatButton } from './SeatButton'
import type { TripSeatView } from './types'

const seat = {
  tripSeatId: 's1',
  seatCode: 'A01',
  seatClassName: 'Giường nằm',
  price: 250000,
  status: 'AVAILABLE',
} as TripSeatView

function Harness({ initial = false }: { initial?: boolean }) {
  const [picked, setPicked] = useState(initial)
  return (
    <SeatButton
      seat={seat}
      picked={picked}
      closed={false}
      locked={false}
      showPrice={false}
      width={72}
      onClick={() => setPicked((v) => !v)}
    />
  )
}

const button = () => screen.getByRole('button', { name: /Ghế A01/ })

it('chạm vào ghế thì dấu tích hiện dần', async () => {
  const { user } = renderWithProviders(<Harness />)
  await user.click(button())
  expect(button()).toHaveAttribute('data-state', 'picked')
  expect(button()).toHaveAttribute('data-tapped')
})

it('ghế đã chọn sẵn khi vào trang thì đứng yên', () => {
  renderWithProviders(<Harness initial />)
  expect(button()).not.toHaveAttribute('data-tapped')
})

it('chọn ghế bằng bàn phím thì đổi ngay, không có chuyển động', async () => {
  const { user } = renderWithProviders(<Harness />)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(button()).toHaveAttribute('data-state', 'picked')
  expect(button()).not.toHaveAttribute('data-tapped')
})
