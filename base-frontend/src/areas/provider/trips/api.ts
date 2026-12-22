import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { apiFetch } from '@/shared/api/client'
import type {
  Page,
  Schedule,
  ScheduleInput,
  Trip,
  TripFilter,
  TripInput,
  TripSummary,
} from './types'

const TRIPS = '/providers/me/trips'
const meta = { errorHandledByPage: true }

export const useTrips = (filter: TripFilter) =>
  useQuery({
    queryKey: ['provider', 'trips', filter],
    queryFn: () => {
      const query = new URLSearchParams({
        from: filter.from,
        to: filter.to,
        page: String(filter.page),
        size: '20',
      })
      for (const key of ['routeId', 'status', 'scheduleId'] as const) {
        const value = filter[key]
        if (value) query.set(key, value)
      }
      return apiFetch<Page<TripSummary>>(`${TRIPS}?${query}`)
    },
    meta,
  })

export const useTrip = (tripId: string | undefined) =>
  useQuery({
    queryKey: ['provider', 'trip', tripId],
    queryFn: () => apiFetch<Trip>(`${TRIPS}/${encodeURIComponent(tripId ?? '')}`),
    enabled: tripId !== undefined,
    // The edit form copies the trip into its fields once, so it must never start from a cached copy.
    gcTime: 0,
    meta,
  })

/** Callers show errors themselves. Every change also affects which routes, vehicles and layouts are locked. */
export function useTripActions() {
  const queryClient = useQueryClient()
  return useMemo(() => {
    const refreshed = async <T>(request: Promise<T>): Promise<T> => {
      try {
        return await request
      } finally {
        // Also after a failure: a failed opening leaves the trip frozen.
        void queryClient.invalidateQueries({ queryKey: ['provider'] })
      }
    }
    const sale = (tripId: string) => `/trips/${encodeURIComponent(tripId)}`
    return {
      saveTrip: (tripId: string | null, input: TripInput) =>
        refreshed(
          apiFetch<Trip>(tripId ? `${TRIPS}/${encodeURIComponent(tripId)}` : TRIPS, {
            method: tripId ? 'PUT' : 'POST',
            body: input,
          }),
        ),
      createSchedule: (input: ScheduleInput) =>
        refreshed(
          apiFetch<Schedule>('/providers/me/trip-schedules', { method: 'POST', body: input }),
        ),
      deleteTrip: (tripId: string) =>
        refreshed(apiFetch<void>(`${TRIPS}/${encodeURIComponent(tripId)}`, { method: 'DELETE' })),
      openTrip: (tripId: string) =>
        refreshed(apiFetch<Trip>(`${sale(tripId)}/opening`, { method: 'POST' })),
      changeSaleState: (tripId: string, status: 'OPEN' | 'SALE_CLOSED') =>
        refreshed(
          apiFetch<Trip>(`${sale(tripId)}/sale-state`, { method: 'POST', body: { status } }),
        ),
    }
  }, [queryClient])
}
