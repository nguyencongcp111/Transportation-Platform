import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import type { Page, StopSuggestion, TripDetail, TripSearchItem, TripSearchParams } from './types'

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
  })
}

export function useTripSearch(params: TripSearchParams) {
  return useInfiniteQuery({
    queryKey: ['trips', 'search', params],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({
        originStopId: params.origin,
        destinationStopId: params.destination,
        date: params.date,
        passengers: String(params.passengers),
        page: String(pageParam),
        size: String(PAGE_SIZE),
      })
      return apiFetch<Page<TripSearchItem>>(`/trips/search?${query}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    // The results page shows the error with a retry button; no extra toast.
    meta: { errorHandledByPage: true },
  })
}

export function useTripDetail(tripId: string, origin: string, destination: string) {
  return useQuery({
    queryKey: ['trips', 'detail', tripId, origin, destination],
    queryFn: () => {
      const query = new URLSearchParams({ originStopId: origin, destinationStopId: destination })
      return apiFetch<TripDetail>(`/trips/${encodeURIComponent(tripId)}?${query}`)
    },
    // The page shows "not found" itself; no extra toast.
    meta: { errorHandledByPage: true },
  })
}
