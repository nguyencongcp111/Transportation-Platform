import type { RouteObject } from 'react-router'

export const driverRoutes: RouteObject = {
  lazy: async () => ({ Component: (await import('./DriverLayout')).DriverLayout }),
  children: [
    {
      index: true,
      lazy: async () => ({ Component: (await import('./pages/DriverHomePage')).DriverHomePage }),
    },
    {
      path: 'profile',
      lazy: async () => ({
        Component: (await import('./pages/DriverProfilePage')).DriverProfilePage,
      }),
    },
  ],
}
