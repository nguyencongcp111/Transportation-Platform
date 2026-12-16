import { screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { RouteErrorPage } from './RouteErrorPage'

it('hiển thị fallback khi route ném lỗi', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  function Boom(): never {
    throw new Error('boom')
  }
  const router = createMemoryRouter([
    { path: '/', Component: Boom, errorElement: <RouteErrorPage /> },
  ])
  renderWithProviders(<RouterProvider router={router} />)
  expect(await screen.findByText('Đã có lỗi xảy ra')).toBeInTheDocument()
  expect(screen.getByText('Trang gặp sự cố ngoài ý muốn.')).toBeInTheDocument()
  expect(screen.queryByText('boom')).not.toBeInTheDocument()
})
