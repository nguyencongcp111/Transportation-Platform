import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { SeatDeckGrid } from './SeatDeckGrid'

type S = { code: string; deck: number; rowNo: number; colNo: number }

function renderGrid(seats: S[], showDeckTitle?: boolean) {
  return renderWithProviders(
    <SeatDeckGrid
      seats={seats}
      seatWidth={64}
      seatKey={(s) => s.code}
      renderSeat={(s) => <button>{s.code}</button>}
      showDeckTitle={showDeckTitle}
    />,
  )
}

it('vẽ mỗi tầng một khối có tiêu đề', () => {
  renderGrid([
    { code: 'A01', deck: 1, rowNo: 1, colNo: 1 },
    { code: 'B01', deck: 2, rowNo: 1, colNo: 1 },
  ])
  expect(screen.getByText('Tầng 1')).toBeInTheDocument()
  expect(screen.getByText('Tầng 2')).toBeInTheDocument()
})

it('để ô trống ở vị trí không có ghế', () => {
  renderGrid([
    { code: 'A01', deck: 1, rowNo: 1, colNo: 1 },
    { code: 'A03', deck: 1, rowNo: 1, colNo: 3 },
  ])
  const grid = screen.getByRole('button', { name: 'A01' }).parentElement!
  expect(grid.children).toHaveLength(3)
  expect(grid.children[1]).toBeEmptyDOMElement()
})

it('đặt ghế theo hàng rồi cột', () => {
  renderGrid([
    { code: 'R2C1', deck: 1, rowNo: 2, colNo: 1 },
    { code: 'R1C2', deck: 1, rowNo: 1, colNo: 2 },
    { code: 'R1C1', deck: 1, rowNo: 1, colNo: 1 },
  ])
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['R1C1', 'R1C2', 'R2C1'])
})

it('ẩn tiêu đề tầng khi trang tự chia tab', () => {
  renderGrid([{ code: 'A01', deck: 1, rowNo: 1, colNo: 1 }], false)
  expect(screen.queryByText('Tầng 1')).not.toBeInTheDocument()
})

it('khoảng cách giữa các ghế mặc định là 8, đổi được từng chiều', () => {
  const seats = [{ code: 'A01', deck: 1, rowNo: 1, colNo: 1 }]
  const { unmount } = renderGrid(seats)
  const grid = () => screen.getByRole('button', { name: 'A01' }).parentElement!
  expect(grid()).toHaveStyle({ rowGap: '8px', columnGap: '8px' })
  unmount()
  renderWithProviders(
    <SeatDeckGrid
      seats={seats}
      seatWidth={64}
      gap={{ column: 28, row: 10 }}
      seatKey={(s) => s.code}
      renderSeat={(s) => <button>{s.code}</button>}
    />,
  )
  expect(grid()).toHaveStyle({ rowGap: '10px', columnGap: '28px' })
})
