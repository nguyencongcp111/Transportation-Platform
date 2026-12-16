import { notifications } from '@mantine/notifications'
import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'

it('hiển thị notification', async () => {
  const { user } = renderWithProviders(
    <button onClick={() => notifications.show({ message: 'Xin chào' })}>Mở</button>,
  )
  await user.click(screen.getByRole('button', { name: 'Mở' }))
  expect(await screen.findByText('Xin chào')).toBeInTheDocument()
})
