import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { apiFetch } from '@/shared/api/client'
import { receiveHold } from './holds'
import type { SeatHold, SeatHoldResponse, TripSeatMap } from './types'

/** Seats change while the customer looks, so the map is reloaded every 15 s and on return to the tab. */
export const SEAT_MAP_REFRESH_MS = 15_000

export const seatMapKey = (tripId: string) => ['trips', 'seats', tripId]
export const currentHoldKey = (tripId: string) => ['holds', 'current', tripId]

export function useTripSeatMap(tripId: string) {
  return useQuery({
    queryKey: seatMapKey(tripId),
    queryFn: () => apiFetch<TripSeatMap>(`/trips/${encodeURIComponent(tripId)}/seats`),
    refetchInterval: SEAT_MAP_REFRESH_MS,
    refetchOnWindowFocus: true,
    staleTime: 0,
    // The page shows "not open yet" or a retry button itself; no extra toast.
    meta: { errorHandledByPage: true },
  })
}

// The booking page shows every hold error on the seat map; no extra toast.
const handledByPage = { errorHandledByPage: true }

/** The customer's own live hold on the trip, or null. Checked as often as the seat map. */
export function useCurrentHold(tripId: string, enabled: boolean) {
  const client = useQueryClient()
  return useQuery({
    queryKey: currentHoldKey(tripId),
    queryFn: async () => {
      const answer = await apiFetch<SeatHoldResponse | undefined>(
        `/holds/current?${new URLSearchParams({ tripId })}`,
      )
      const previous = client.getQueryData<SeatHold | null>(currentHoldKey(tripId)) ?? null
      return receiveHold(answer ?? null, previous, performance.now(), Date.now())
    },
    enabled,
    refetchInterval: SEAT_MAP_REFRESH_MS,
    refetchOnWindowFocus: true,
    staleTime: 0,
    meta: handledByPage,
  })
}

/** Writes a newer truth about the hold; an older "current hold" answer still on its way is dropped. */
function useStoreHold(tripId: string) {
  const client = useQueryClient()
  return useCallback(
    async (answer: SeatHoldResponse | null) => {
      await client.cancelQueries({ queryKey: currentHoldKey(tripId) })
      client.setQueryData<SeatHold | null>(currentHoldKey(tripId), (previous) =>
        answer ? receiveHold(answer, previous ?? null, performance.now(), Date.now()) : null,
      )
      void client.invalidateQueries({ queryKey: seatMapKey(tripId) })
    },
    [client, tripId],
  )
}

/** After a failed change the server decides what is true: ask for both again. */
function useReloadHold(tripId: string) {
  const client = useQueryClient()
  return () => {
    void client.invalidateQueries({ queryKey: currentHoldKey(tripId) })
    void client.invalidateQueries({ queryKey: seatMapKey(tripId) })
  }
}

/** Holds exactly these seats, replacing the customer's earlier hold on the trip. */
export function useHoldSeats(tripId: string) {
  const store = useStoreHold(tripId)
  const reload = useReloadHold(tripId)
  return useMutation({
    mutationFn: (tripSeatIds: string[]) =>
      apiFetch<SeatHoldResponse>('/holds', { method: 'POST', body: { tripId, tripSeatIds } }),
    onSuccess: store,
    onError: reload,
    meta: handledByPage,
  })
}

/** Gives back some seats of the hold, or the whole hold when `tripSeatIds` is missing. */
export function useReleaseSeats(tripId: string) {
  const store = useStoreHold(tripId)
  const reload = useReloadHold(tripId)
  return useMutation({
    mutationFn: ({ holdId, tripSeatIds }: { holdId: string; tripSeatIds?: string[] }) => {
      const seats = new URLSearchParams(tripSeatIds?.map((id) => ['tripSeatId', id]))
      const path = `/holds/${encodeURIComponent(holdId)}`
      return apiFetch<SeatHoldResponse | undefined>(tripSeatIds ? `${path}/seats?${seats}` : path, {
        method: 'DELETE',
      })
    },
    onSuccess: (answer) => store(answer ?? null),
    onError: reload,
    meta: handledByPage,
  })
}

/** Forgets a hold whose time ran out and shows its seats as the server has them now. */
export function useForgetHold(tripId: string) {
  const store = useStoreHold(tripId)
  return useCallback(() => store(null), [store])
}
