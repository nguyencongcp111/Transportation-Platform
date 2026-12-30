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
      path: 'search',
      lazy: async () => ({
        Component: (await import('./pages/SearchResultsPage')).SearchResultsPage,
      }),
    },
    {
      path: 'trips/:tripId',
      lazy: async () => ({
        Component: (await import('./pages/TripDetailPage')).TripDetailPage,
      }),
    },
    {
      path: 'trips/:tripId/details',
      lazy: async () => ({
        Component: (await import('./pages/BookingDetailsPage')).BookingDetailsPage,
      }),
    },
    {
      path: 'bookings',
      lazy: async () => ({ Component: (await import('./pages/MyBookingsPage')).MyBookingsPage }),
    },
    {
      path: 'bookings/:bookingId',
      lazy: async () => ({ Component: (await import('./pages/BookingPage')).BookingPage }),
    },
    {
      path: 'bookings/:bookingId/ticket',
      lazy: async () => ({ Component: (await import('./pages/TicketPage')).TicketPage }),
    },
    {
      path: 'provider-application',
      lazy: async () => ({
        Component: (await import('./pages/ProviderApplicationPage')).ProviderApplicationPage,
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
