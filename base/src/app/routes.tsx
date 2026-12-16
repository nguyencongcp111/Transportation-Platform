import type { RouteObject } from 'react-router'
import { customerRoutes } from '@/areas/customer/routes'
import { FullPageLoader } from '@/shared/ui'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RouteErrorPage } from './pages/RouteErrorPage'

// Areas export path-less route objects; the app decides paths and guards.
export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <RouteErrorPage />,
    HydrateFallback: FullPageLoader,
    children: [
      { path: 'login', element: <LoginPage /> },
      { errorElement: <RouteErrorPage />, children: [customerRoutes] },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
