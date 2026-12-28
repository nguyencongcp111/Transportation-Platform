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

it('trang 404 và trang lỗi có đúng một h1', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  function Boom(): never {
    throw new Error('boom')
  }
  const routes = [
    { path: '/', Component: Boom, errorElement: <RouteErrorPage /> },
    { path: '/other', element: null, errorElement: <RouteErrorPage /> },
  ]
  const h1 = () => screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)
  const broken = renderWithProviders(<RouterProvider router={createMemoryRouter(routes)} />)
  expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  expect(h1()).toEqual(['Đã có lỗi xảy ra'])
  broken.unmount()
  renderWithProviders(
    <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/nowhere'] })} />,
  )
  expect(await screen.findByRole('link', { name: 'Về trang chủ' })).toBeInTheDocument()
  expect(h1()).toEqual(['Không tìm thấy trang'])
})
