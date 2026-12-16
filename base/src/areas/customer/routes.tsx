import type { RouteObject } from 'react-router'

export const customerRoutes: RouteObject = {
  lazy: async () => ({ Component: (await import('./CustomerLayout')).CustomerLayout }),
  children: [
    {
      index: true,
      lazy: async () => ({
        Component: (await import('./pages/CustomerHomePage')).CustomerHomePage,
      }),
    },
    {
      path: 'account',
      lazy: async () => ({
        Component: (await import('./pages/CustomerAccountPage')).CustomerAccountPage,
      }),
    },
  ],
}
