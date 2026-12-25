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
  { path: '/', element: <p>Trang khách</p> },
  { path: '/admin', element: <p>Trang admin</p> },
  { path: '/support', element: <p>Trang hỗ trợ</p> },
  { path: '/driver', element: <p>Trang tài xế</p> },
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

it.each<[Role[], string]>([
  [['customer'], 'Trang khách'],
  [['customer', 'driver'], 'Trang tài xế'],
  [['customer', 'supporter'], 'Trang hỗ trợ'],
  [['customer', 'driver', 'admin'], 'Trang admin'],
])('không có vai trò được phép (%s) → %s', async (roles, home) => {
  renderGuard(roles)
  expect(await screen.findByText(home)).toBeInTheDocument()
  expect(screen.queryByText('Bí mật')).not.toBeInTheDocument()
})
