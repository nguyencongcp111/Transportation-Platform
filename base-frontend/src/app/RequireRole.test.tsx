import { screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router'
import { expect, it } from 'vitest'
import { createMockUser, MOCK_AUTH_STORAGE_KEY, type Role } from '@/shared/auth'
import { renderWithProviders } from '@/test/render'
import { RequireRole } from './RequireRole'

function LoginProbe() {
  const { search } = useLocation()
  return <p>login{search}</p>
}

const testRoutes: RouteObject[] = [
  { path: '/login', element: <LoginProbe /> },
  {
    path: '/secret',
    element: <RequireRole allow={['admin']} />,
    children: [{ index: true, element: <p>Bí mật</p> }],
  },
]

function renderGuard(signedInAs?: Role) {
  if (signedInAs) {
    sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser(signedInAs)))
  }
  return renderWithProviders(
    <RouterProvider router={createMemoryRouter(testRoutes, { initialEntries: ['/secret'] })} />,
  )
}

it('chưa đăng nhập → về login kèm redirectTo', async () => {
  renderGuard()
  expect(await screen.findByText('login?redirectTo=%2Fsecret')).toBeInTheDocument()
})

it('sai vai trò → 403', async () => {
  renderGuard('customer')
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})

it('đúng vai trò → nội dung', async () => {
  renderGuard('admin')
  expect(await screen.findByText('Bí mật')).toBeInTheDocument()
})
