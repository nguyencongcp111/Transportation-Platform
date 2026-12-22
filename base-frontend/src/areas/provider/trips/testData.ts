import type { Page, Trip, TripSummary } from './types'

export const TRIP_ID = '00000000-0000-0000-0000-00000000a701'

export function tripSummary(overrides: Partial<TripSummary> = {}): TripSummary {
  return {
    tripId: TRIP_ID,
    scheduleId: null,
    status: 'DRAFT',
    editable: true,
    openingPending: false,
    routeId: '00000000-0000-0000-0000-00000000c101',
    routeName: 'Hà Nội - Ninh Bình',
    vehicleId: '00000000-0000-0000-0000-000000008101',
    plate: '29F-123.45',
    departureDate: '2030-12-20',
    departureTime: '08:00',
    departureAt: '2030-12-20T01:00:00Z',
    arrivalAt: '2030-12-20T02:50:00Z',
    priceFrom: 250_000,
    ...overrides,
  }
}

export function trip(overrides: Partial<Trip> = {}): Trip {
  return {
    ...tripSummary(),
    fares: [
      {
        seatClassId: '00000000-0000-0000-0000-00000000e101',
        seatClassName: 'Thường',
        price: 250_000,
      },
      { seatClassId: '00000000-0000-0000-0000-00000000e102', seatClassName: 'VIP', price: 400_000 },
    ],
    ...overrides,
  }
}

export const page = (content: TripSummary[]): Page<TripSummary> => ({
  content,
  page: 0,
  size: 20,
  totalElements: content.length,
  totalPages: 1,
  first: true,
  last: true,
})
