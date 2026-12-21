import { screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { Role } from '@/shared/auth'
import { fakeUser, stubAuthServer } from '@/test/authServer'
import { renderWithProviders } from '@/test/render'
import { RequireRole } from './RequireRole'

afterEach(() => {
  vi.unstubAllGlobals()
})

function LoginProbe() {
  const { search } = useLocation()
  return <p>login{search}</p>
}

const testRoutes: RouteObject[] = [
  { path: '/login', element: <LoginProbe /> },
  {
    path: '/secret',
    element: <RequireRole allow={['provider']} />,
    children: [{ index: true, element: <p>Bí mật</p> }],
  },
]

function renderGuard(roles?: Role[]) {
  stubAuthServer({ user: roles ? fakeUser(roles) : null })
  return renderWithProviders(
    <RouterProvider router={createMemoryRouter(testRoutes, { initialEntries: ['/secret'] })} />,
  )
}

it('đang khôi phục phiên → hiển thị loader', () => {
  renderGuard(['provider'])
  expect(screen.getByLabelText('Đang tải')).toBeInTheDocument()
})

it('chưa đăng nhập → về login kèm redirectTo', async () => {
  renderGuard()
  expect(await screen.findByText('login?redirectTo=%2Fsecret')).toBeInTheDocument()
})

it('có ít nhất một vai trò được phép → nội dung', async () => {
  renderGuard(['customer', 'provider'])
  expect(await screen.findByText('Bí mật')).toBeInTheDocument()
})

it('không có vai trò được phép → 403', async () => {
  renderGuard(['customer'])
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})
