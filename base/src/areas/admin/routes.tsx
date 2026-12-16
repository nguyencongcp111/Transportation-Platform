import type { RouteObject } from 'react-router'

export const adminRoutes: RouteObject = {
  lazy: async () => ({ Component: (await import('./AdminLayout')).AdminLayout }),
  children: [
    {
      index: true,
      lazy: async () => ({
        Component: (await import('./pages/AdminDashboardPage')).AdminDashboardPage,
      }),
    },
  ],
}
