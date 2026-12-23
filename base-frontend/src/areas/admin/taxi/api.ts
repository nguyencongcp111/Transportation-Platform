import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import { todayInVietnam } from '@/shared/lib/format'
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

/** expectedVersion: the profile version the admin reviewed (stale → 409 DRIVER_PROFILE_CHANGED). */
export const approveDriver = (driverId: string, expectedVersion: number) =>
  apiFetch<AdminDriverDetail>(`/drivers/${encodeURIComponent(driverId)}/approve`, {
    method: 'POST',
    body: { expectedVersion },
  })

export const rejectDriver = (driverId: string, reason: string, expectedVersion: number) =>
  apiFetch<AdminDriverDetail>(`/drivers/${encodeURIComponent(driverId)}/reject`, {
    method: 'POST',
    body: { reason, expectedVersion },
  })

export function useTaxiVehicleTypes() {
  return useQuery({
    queryKey: ['admin', 'taxi', 'vehicle-types'],
    queryFn: () => apiFetch<TaxiVehicleType[]>('/taxi/vehicle-types'),
    meta: { errorHandledByPage: true },
  })
}

export type FareRuleRow = { type: TaxiVehicleType; rule: FareRule }

const day = (row: FareRuleRow) => todayInVietnam(new Date(row.rule.effectiveFrom))

/** The fare history of every type as one list: newest day first, then by type name, then newest version. */
export function useFareRules(types: TaxiVehicleType[]) {
  return useQueries({
    queries: types.map(({ code }) => ({
      queryKey: ['admin', 'taxi', 'fare-rules', code],
      queryFn: () =>
        apiFetch<FareRule[]>(`/taxi/vehicle-types/${encodeURIComponent(code)}/fare-rules`),
      meta: { errorHandledByPage: true },
    })),
    combine: (results) => ({
      // A list that silently misses one type would be read as the whole price list.
      data: results.every((r) => r.data !== undefined)
        ? types
            .flatMap((type, i) => (results[i].data ?? []).map((rule) => ({ type, rule })))
            .sort(
              (a, b) =>
                day(b).localeCompare(day(a)) ||
                a.type.name.localeCompare(b.type.name, 'vi') ||
                b.rule.version - a.rule.version,
            )
        : undefined,
      isPending: !results.some((r) => r.isError) && results.some((r) => r.isPending),
      error: results.find((r) => r.isError)?.error ?? null,
      refetch: () => Promise.all(results.filter((r) => r.isError).map((r) => r.refetch())),
    }),
  })
}

export const addFareRule = (code: string, rule: NewFareRule) =>
  apiFetch<FareRule>(`/taxi/vehicle-types/${encodeURIComponent(code)}/fare-rules`, {
    method: 'POST',
    body: rule,
  })
