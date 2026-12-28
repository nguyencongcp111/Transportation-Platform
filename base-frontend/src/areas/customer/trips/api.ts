import { hashKey, keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import { toApiParams, type TripFilterValues } from './tripFilters'
import type { SearchPage, StopSuggestion, TripDetail, TripSearchParams } from './types'

const PAGE_SIZE = 20

export function useStopSuggestions(query: string, originStopId?: string) {
  const enabled = query.trim().length >= 2 || !!originStopId
  return useQuery({
    queryKey: ['stops', 'suggestions', query.trim(), originStopId ?? null],
    queryFn: () => {
      const params = new URLSearchParams({ query: query.trim() })
      if (originStopId) params.set('originStopId', originStopId)
      return apiFetch<StopSuggestion[]>(`/stops/suggestions?${params}`)
    },
    enabled,
    staleTime: 5 * 60_000,
    // The field says it itself; no extra toast.
    meta: { errorHandledByPage: true },
  })
}

export function useTripSearch(params: TripSearchParams, filters: TripFilterValues) {
  return useInfiniteQuery({
    queryKey: ['trips', 'search', params, filters],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({
        originStopId: params.origin,
        destinationStopId: params.destination,
        date: params.date,
        passengers: String(params.passengers),
        page: String(pageParam),
        size: String(PAGE_SIZE),
      })
      toApiParams(filters).forEach(([name, value]) => query.append(name, value))
      return apiFetch<SearchPage>(`/trips/search?${query}`)
    },
    initialPageParam: 0,
    // Changing a filter keeps the list and the filter options on screen until the answer arrives.
    placeholderData: keepPreviousData,
    // Longer than a hold lasts: coming back from a trip finds the list, and the place in it.
    gcTime: 30 * 60_000,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    // The results page shows the error with a retry button; no extra toast.
    meta: { errorHandledByPage: true },
  })
}

export function useTripDetail(tripId: string, origin: string, destination: string) {
  const queryKey = ['trips', 'detail', tripId, origin, destination]
  return useQuery({
    queryKey,
    // The end of a session empties the cache. Keep this trip (public data) on screen while it reloads:
    // going back to the loader would drop the booking step, and with it the call to sign in again.
    placeholderData: (previous, query) =>
      query && hashKey(query.queryKey) === hashKey(queryKey) ? previous : undefined,
    queryFn: () => {
      const query = new URLSearchParams({ originStopId: origin, destinationStopId: destination })
      return apiFetch<TripDetail>(`/trips/${encodeURIComponent(tripId)}?${query}`)
    },
    // The page shows "not found" itself; no extra toast.
    meta: { errorHandledByPage: true },
  })
}
