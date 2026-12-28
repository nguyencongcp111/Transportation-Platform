import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import type { TripSeatMap } from './types'

/** Seats change while the customer looks, so the map is reloaded every 15 s and on return to the tab. */
export const SEAT_MAP_REFRESH_MS = 15_000

export function useTripSeatMap(tripId: string) {
  return useQuery({
    queryKey: ['trips', 'seats', tripId],
    queryFn: () => apiFetch<TripSeatMap>(`/trips/${encodeURIComponent(tripId)}/seats`),
    refetchInterval: SEAT_MAP_REFRESH_MS,
    refetchOnWindowFocus: true,
    staleTime: 0,
    // The page shows "not open yet" or a retry button itself; no extra toast.
    meta: { errorHandledByPage: true },
  })
}
