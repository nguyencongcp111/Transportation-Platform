import { screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { PassengerStepper } from './PassengerStepper'

function Stepper({ start }: { start: number }) {
  const [value, setValue] = useState(start)
  return <PassengerStepper value={value} onChange={setValue} />
}

it('không xuống dưới 1, không lên quá 5, và không mất chỗ đang đứng', async () => {
  const { user } = renderWithProviders(<Stepper start={4} />)
  const group = within(screen.getByRole('group', { name: 'Số khách' }))
  const less = group.getByRole('button', { name: 'Bớt khách' })
  const more = group.getByRole('button', { name: 'Thêm khách' })
  await user.click(more)
  await user.click(more)
  expect(group.getByRole('status')).toHaveTextContent(/^5$/)
  expect(more).toHaveAttribute('aria-disabled', 'true')
  expect(more).toHaveFocus()
  for (let i = 0; i < 6; i++) await user.click(less)
  expect(group.getByRole('status')).toHaveTextContent(/^1$/)
  expect(less).toHaveAttribute('aria-disabled', 'true')
})
