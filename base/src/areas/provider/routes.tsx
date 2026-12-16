import type { RouteObject } from 'react-router'

export const providerRoutes: RouteObject = {
  lazy: async () => ({ Component: (await import('./ProviderLayout')).ProviderLayout }),
  children: [
    {
      index: true,
      lazy: async () => ({
        Component: (await import('./pages/ProviderDashboardPage')).ProviderDashboardPage,
      }),
    },
  ],
}
