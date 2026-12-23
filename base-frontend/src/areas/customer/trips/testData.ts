import type { SearchPage, TripDetail, TripFacets, TripSearchItem } from './types'

export const PROVIDER_ID = '00000000-0000-0000-0000-00000000a001'
export const STOP_A = {
  stopId: '00000000-0000-0000-0000-00000000b001',
  name: 'Bến xe Mỹ Đình',
  ward: 'P. Từ Liêm',
  province: 'Hà Nội',
}
export const STOP_B = {
  stopId: '00000000-0000-0000-0000-00000000b004',
  name: 'Bến xe Niệm Nghĩa',
  ward: 'P. Lê Chân',
  province: 'Hải Phòng',
}

export function trip(overrides: Partial<TripSearchItem> = {}): TripSearchItem {
  return {
    tripId: '11111111-1111-1111-1111-111111111111',
    providerId: PROVIDER_ID,
    providerName: 'Nhà xe Demo Bắc Nam',
    routeName: 'Hà Nội - Hải Phòng',
    origin: { stopId: STOP_A.stopId, name: STOP_A.name },
    destination: { stopId: STOP_B.stopId, name: STOP_B.name },
    departureTime: '2026-12-17T01:00:00Z',
    arrivalTime: '2026-12-17T03:30:00Z',
    durationMinutes: 150,
    priceFrom: 180000,
    vehicleTypeName: 'Xe giường nằm 36 chỗ',
    vehicleCategory: 'COACH',
    seatClasses: [
      { seatClassId: 'c2', name: 'Tầng trên', amenities: 'Wifi, nước uống', price: 180000 },
      { seatClassId: 'c1', name: 'Tầng dưới', amenities: 'Wifi, chăn', price: 250000 },
    ],
    availableSeats: 12,
    availabilityKnown: true,
    ...overrides,
  }
}

/** Facets of an unfiltered search that found exactly these trips. */
export function facetsOf(trips: TripSearchItem[]): TripFacets {
  const providers = new Map<string, TripFacets['providers'][number]>()
  for (const { providerId, providerName } of trips) {
    const tripCount = (providers.get(providerId)?.tripCount ?? 0) + 1
    providers.set(providerId, { providerId, name: providerName, tripCount })
  }
  const prices = trips.flatMap((t) => t.seatClasses.map((c) => c.price))
  return {
    totalTrips: trips.length,
    providers: [...providers.values()],
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
  }
}

export function page(
  content: TripSearchItem[],
  last = true,
  pageIndex = 0,
  facets: TripFacets = facetsOf(content),
): SearchPage {
  return {
    content,
    page: pageIndex,
    size: 20,
    totalElements: content.length,
    totalPages: 1,
    first: pageIndex === 0,
    last,
    facets,
  }
}

export function detail(overrides: Partial<TripDetail> = {}): TripDetail {
  return {
    tripId: '11111111-1111-1111-1111-111111111111',
    providerName: 'Nhà xe Demo Bắc Nam',
    vehicleTypeName: 'Xe giường nằm 36 chỗ',
    routeName: 'Hà Nội - Hải Phòng',
    origin: { stopId: STOP_A.stopId, name: STOP_A.name },
    destination: { stopId: STOP_B.stopId, name: STOP_B.name },
    departureTime: '2026-12-17T01:00:00Z',
    arrivalTime: '2026-12-17T03:30:00Z',
    durationMinutes: 150,
    seatClasses: [
      {
        seatClassId: 'c2',
        name: 'Giường nằm tầng trên',
        amenities: 'Wifi, nước uống',
        price: 180000,
      },
      {
        seatClassId: 'c1',
        name: 'Giường nằm tầng dưới',
        amenities: 'Wifi, nước uống, chăn',
        price: 250000,
      },
    ],
    pickupPoints: [
      { stopId: STOP_A.stopId, name: 'Bến xe Mỹ Đình', time: '2026-12-17T01:00:00Z' },
      { stopId: 'g', name: 'Bến xe Giáp Bát', time: '2026-12-17T01:30:00Z' },
    ],
    dropoffPoints: [
      { stopId: STOP_B.stopId, name: 'Bến xe Niệm Nghĩa', time: '2026-12-17T03:30:00Z' },
    ],
    availableSeats: 12,
    availabilityKnown: true,
    ...overrides,
  }
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
