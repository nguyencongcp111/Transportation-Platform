import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, it } from 'vitest'
import { AuthProvider } from '@/shared/auth'
import { LoginPage } from './LoginPage'

it('khi tắt mock auth thì không có nút đăng nhập giả lập', () => {
  const router = createMemoryRouter([{ path: '/', element: <LoginPage /> }])
  render(
    <MantineProvider>
      <AuthProvider mockAuthEnabled={false}>
        <RouterProvider router={router} />
      </AuthProvider>
    </MantineProvider>,
  )
  expect(screen.getByText('Đăng nhập giả lập đã bị tắt ở bản build này.')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
