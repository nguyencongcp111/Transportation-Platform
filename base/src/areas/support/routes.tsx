import type { RouteObject } from 'react-router'

export const supportRoutes: RouteObject = {
  lazy: async () => ({ Component: (await import('./SupportLayout')).SupportLayout }),
  children: [
    {
      index: true,
      lazy: async () => ({
        Component: (await import('./pages/SupportDashboardPage')).SupportDashboardPage,
      }),
    },
  ],
}
