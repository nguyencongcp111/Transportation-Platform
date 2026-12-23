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
    {
      path: 'trips',
      lazy: async () => ({ Component: (await import('./pages/TripListPage')).TripListPage }),
      children: [
        {
          path: 'new',
          lazy: async () => ({ Component: (await import('./pages/TripDialog')).TripDialog }),
        },
        {
          path: ':tripId',
          lazy: async () => ({ Component: (await import('./pages/TripDialog')).TripDialog }),
        },
      ],
    },
    {
      path: 'routes',
      lazy: async () => ({ Component: (await import('./pages/RouteListPage')).RouteListPage }),
      // Dialogs over the list, with addresses of their own.
      children: [
        {
          path: 'new',
          lazy: async () => ({ Component: (await import('./pages/RouteDialog')).RouteDialog }),
        },
        {
          path: ':routeId',
          lazy: async () => ({ Component: (await import('./pages/RouteDialog')).RouteDialog }),
        },
      ],
    },
    {
      path: 'vehicles',
      lazy: async () => ({ Component: (await import('./pages/VehicleListPage')).VehicleListPage }),
    },
    {
      path: 'seat-layouts',
      lazy: async () => ({
        Component: (await import('./pages/SeatLayoutListPage')).SeatLayoutListPage,
      }),
    },
    {
      path: 'seat-layouts/:layoutId',
      lazy: async () => ({
        Component: (await import('./pages/SeatLayoutDetailPage')).SeatLayoutDetailPage,
      }),
    },
    {
      path: 'fleet',
      lazy: async () => ({
        Component: (await import('./pages/FleetSettingsPage')).FleetSettingsPage,
      }),
    },
  ],
}
