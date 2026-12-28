import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { MonthCalendar } from './MonthCalendar'

function renderCalendar(value = '2026-12-24', min = '2026-12-20') {
  const onChange = vi.fn()
  return {
    onChange,
    ...renderWithProviders(<MonthCalendar value={value} min={min} onChange={onChange} />),
  }
}

const day = (label: string) => screen.getByRole('button', { name: label })

it('mở ở tháng của ngày đang chọn', () => {
  renderCalendar()
  expect(screen.getByText('Tháng 12, 2026')).toBeInTheDocument()
  for (const d of ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'])
    expect(screen.getByText(d)).toBeInTheDocument()
})

it('ngày đang chọn được đánh dấu', () => {
  renderCalendar()
  expect(day('24 tháng 12 năm 2026')).toHaveAttribute('aria-pressed', 'true')
  expect(day('25 tháng 12 năm 2026')).toHaveAttribute('aria-pressed', 'false')
})

it('ngày đã qua bị khoá, hôm nay chọn được', () => {
  renderCalendar()
  expect(day('19 tháng 12 năm 2026')).toBeDisabled()
  expect(day('20 tháng 12 năm 2026')).toBeEnabled()
})

it('chọn ngày gọi onChange', async () => {
  const { user, onChange } = renderCalendar()
  await user.click(day('26 tháng 12 năm 2026'))
  expect(onChange).toHaveBeenCalledWith('2026-12-26')
})

it('tháng trước khoá ở tháng hiện tại', () => {
  renderCalendar()
  expect(screen.getByRole('button', { name: 'Tháng trước' })).toBeDisabled()
})

it('sang tháng sau rồi chọn', async () => {
  const { user, onChange } = renderCalendar()
  await user.click(screen.getByRole('button', { name: 'Tháng sau' }))
  expect(screen.getByText('Tháng 1, 2027')).toBeInTheDocument()
  await user.click(day('3 tháng 1 năm 2027'))
  expect(onChange).toHaveBeenCalledWith('2027-01-03')
  expect(screen.getByRole('button', { name: 'Tháng trước' })).toBeEnabled()
})

it('link cũ: ngày đang xem đã qua', () => {
  renderCalendar('2026-12-10', '2026-12-20')
  expect(day('10 tháng 12 năm 2026')).toHaveAttribute('aria-pressed', 'true')
  expect(day('10 tháng 12 năm 2026')).toBeDisabled()
})

it.each(['', '17/12/2026', '2026-13-01'])(
  'ngày không hợp lệ (%j) thì mở ở tháng của min, không đánh dấu ngày nào',
  (value) => {
    renderCalendar(value, '2026-12-20')
    expect(screen.getByText('Tháng 12, 2026')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
  },
)
