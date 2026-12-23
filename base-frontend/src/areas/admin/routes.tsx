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
    {
      path: 'drivers',
      lazy: async () => ({
        Component: (await import('./pages/DriverReviewListPage')).DriverReviewListPage,
      }),
    },
    {
      path: 'drivers/:driverId',
      lazy: async () => ({
        Component: (await import('./pages/DriverReviewDetailPage')).DriverReviewDetailPage,
      }),
    },
    {
      path: 'providers',
      lazy: async () => ({
        Component: (await import('./pages/ProviderReviewListPage')).ProviderReviewListPage,
      }),
    },
    {
      path: 'providers/:providerId',
      lazy: async () => ({
        Component: (await import('./pages/ProviderReviewDetailPage')).ProviderReviewDetailPage,
      }),
    },
    {
      path: 'taxi-fares',
      lazy: async () => ({ Component: (await import('./pages/TaxiFaresPage')).TaxiFaresPage }),
    },
    {
      path: 'users',
      lazy: async () => ({ Component: (await import('./pages/UserListPage')).UserListPage }),
    },
    {
      path: 'users/:userId',
      lazy: async () => ({ Component: (await import('./pages/UserDetailPage')).UserDetailPage }),
    },
  ],
}
