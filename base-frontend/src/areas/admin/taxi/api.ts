import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import type {
  AdminDriverDetail,
  AdminDriverSummary,
  DriverStatus,
  FareRule,
  NewFareRule,
  Page,
  TaxiVehicleType,
} from './types'

const PAGE_SIZE = 20

export function useDriverReviews(status: DriverStatus) {
  return useInfiniteQuery({
    queryKey: ['admin', 'drivers', status],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({
        status,
        page: String(pageParam),
        size: String(PAGE_SIZE),
      })
      return apiFetch<Page<AdminDriverSummary>>(`/drivers?${query}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    meta: { errorHandledByPage: true },
  })
}

export function useDriverDetail(driverId: string) {
  return useQuery({
    queryKey: ['admin', 'driver', driverId],
    queryFn: () => apiFetch<AdminDriverDetail>(`/drivers/${encodeURIComponent(driverId)}`),
    meta: { errorHandledByPage: true },
  })
}

export const approveDriver = (driverId: string) =>
  apiFetch<AdminDriverDetail>(`/drivers/${encodeURIComponent(driverId)}/approve`, {
    method: 'POST',
  })

export const rejectDriver = (driverId: string, reason: string) =>
  apiFetch<AdminDriverDetail>(`/drivers/${encodeURIComponent(driverId)}/reject`, {
    method: 'POST',
    body: { reason },
  })

export function useTaxiVehicleTypes() {
  return useQuery({
    queryKey: ['admin', 'taxi', 'vehicle-types'],
    queryFn: () => apiFetch<TaxiVehicleType[]>('/taxi/vehicle-types'),
    meta: { errorHandledByPage: true },
  })
}

export function useFareHistory(code: string) {
  return useQuery({
    queryKey: ['admin', 'taxi', 'fare-rules', code],
    queryFn: () =>
      apiFetch<FareRule[]>(`/taxi/vehicle-types/${encodeURIComponent(code)}/fare-rules`),
    meta: { errorHandledByPage: true },
  })
}

export const addFareRule = (code: string, rule: NewFareRule) =>
  apiFetch<FareRule>(`/taxi/vehicle-types/${encodeURIComponent(code)}/fare-rules`, {
    method: 'POST',
    body: rule,
  })
