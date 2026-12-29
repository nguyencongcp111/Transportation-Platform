import type { RouteObject } from 'react-router'
import { adminRoutes } from '@/areas/admin/routes'
import { customerRoutes } from '@/areas/customer/routes'
import { driverRoutes } from '@/areas/driver/routes'
import { providerRoutes } from '@/areas/provider/routes'
import { supportRoutes } from '@/areas/support/routes'
import { FullPageLoader } from '@/shared/ui'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'
import { RouteErrorPage } from './pages/RouteErrorPage'
import { RequireRole } from './RequireRole'

// Areas export path-less route objects; the app decides paths and guards.
export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <RouteErrorPage />,
    HydrateFallback: FullPageLoader,
    children: [
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { errorElement: <RouteErrorPage />, children: [customerRoutes] },
      {
        path: 'bank-simulator/:ref',
        lazy: async () => ({
          Component: (await import('./pages/BankSimulatorPage')).BankSimulatorPage,
        }),
      },
      {
        path: 'provider',
        element: <RequireRole allow={['provider']} />,
        errorElement: <RouteErrorPage />,
        children: [providerRoutes],
      },
      {
        path: 'driver',
        element: <RequireRole allow={['driver']} />,
        errorElement: <RouteErrorPage />,
        children: [driverRoutes],
      },
      {
        path: 'admin',
        element: <RequireRole allow={['admin']} />,
        errorElement: <RouteErrorPage />,
        children: [adminRoutes],
      },
      {
        path: 'support',
        element: <RequireRole allow={['supporter']} />,
        errorElement: <RouteErrorPage />,
        children: [supportRoutes],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
