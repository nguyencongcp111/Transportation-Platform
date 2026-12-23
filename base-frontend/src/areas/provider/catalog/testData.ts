import type { Route, RouteSummary, Stop } from './types'

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export const problemJson = (status: number, code: string) =>
  new Response(JSON.stringify({ status, title: 'Error', detail: code, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

export const ROUTE_ID = '00000000-0000-0000-0000-00000000c101'

export const stops: Stop[] = [
  {
    stopId: '00000000-0000-0000-0000-0000000000b1',
    name: 'Bến xe Mỹ Đình',
    ward: 'P. Từ Liêm',
    province: 'Hà Nội',
  },
  {
    stopId: '00000000-0000-0000-0000-0000000000b2',
    name: 'Ngã ba Phủ Lý',
    ward: 'P. Phủ Lý',
    province: 'Hà Nam',
  },
  {
    stopId: '00000000-0000-0000-0000-0000000000b3',
    name: 'Bến xe Ninh Bình',
    ward: 'P. Hoa Lư',
    province: 'Ninh Bình',
  },
]

export function route(overrides: Partial<Route> = {}): Route {
  return {
    routeId: ROUTE_ID,
    name: 'Hà Nội - Ninh Bình',
    status: 'ACTIVE',
    inUse: false,
    stops: [
      { ...stops[0], stopSeq: 1, offsetMin: 0, pickup: true, dropoff: false },
      { ...stops[1], stopSeq: 2, offsetMin: 60, pickup: true, dropoff: true },
      { ...stops[2], stopSeq: 3, offsetMin: 110, pickup: false, dropoff: true },
    ],
    ...overrides,
  }
}

export function routeSummary(overrides: Partial<RouteSummary> = {}): RouteSummary {
  return {
    routeId: ROUTE_ID,
    name: 'Hà Nội - Ninh Bình',
    status: 'ACTIVE',
    stopCount: 3,
    firstStopName: 'Bến xe Mỹ Đình',
    lastStopName: 'Bến xe Ninh Bình',
    firstStopAddress: 'P. Từ Liêm, Hà Nội',
    lastStopAddress: 'P. Hoa Lư, Ninh Bình',
    ...overrides,
  }
}
