import type { TripSeatMap, TripSeatView } from './types'

// Seat picking on the booking page. Pure functions; none changes its arguments.
// A selection is a list of tripSeatIds in the order the customer picked them.

export type ToggleRefusal = 'NOT_AVAILABLE' | 'LIMIT_REACHED'

/** Picks or unpicks one seat. Only AVAILABLE seats can be picked, and at most `max` of them. */
export function toggleSeat(
  selected: readonly string[],
  seat: TripSeatView,
  max: number,
): { selected: string[]; refused?: ToggleRefusal } {
  if (selected.includes(seat.tripSeatId)) {
    return { selected: selected.filter((id) => id !== seat.tripSeatId) }
  }
  if (seat.status !== 'AVAILABLE') return { selected: [...selected], refused: 'NOT_AVAILABLE' }
  if (selected.length >= max) return { selected: [...selected], refused: 'LIMIT_REACHED' }
  return { selected: [...selected, seat.tripSeatId] }
}

/** "1/2 ghế" next to the number of passengers searched for; past it, or without it, only "3 ghế". */
export function seatCount(count: number, passengers: number | null): string {
  return passengers !== null && count <= passengers ? `${count}/${passengers} ghế` : `${count} ghế`
}

/** Sum of each picked seat's own price: seat classes on one trip cost different amounts. */
export function selectionTotal(
  seats: readonly Pick<TripSeatView, 'tripSeatId' | 'price'>[],
  selected: readonly string[],
): number {
  const price = new Map(seats.map((s) => [s.tripSeatId, s.price]))
  return selected.reduce((sum, id) => sum + (price.get(id) ?? 0), 0)
}

/**
 * Brings a selection in line with a newer seat map. Seats someone else held or bought meanwhile are
 * dropped and returned in `lost`, so the page can name them. When the trip stops selling, everything is
 * dropped and nothing counts as lost. A seat missing from the map (seats are frozen once a trip opens) is
 * dropped without a word.
 */
export function reconcileSelection(
  selected: readonly string[],
  map: TripSeatMap,
): { selected: string[]; lost: TripSeatView[] } {
  if (!map.onSale) return { selected: [], lost: [] }
  const byId = new Map(map.seats.map((s) => [s.tripSeatId, s]))
  const lost = selected.flatMap((id) => {
    const seat = byId.get(id)
    return seat && seat.status !== 'AVAILABLE' ? [seat] : []
  })
  const kept = selected.filter((id) => byId.get(id)?.status === 'AVAILABLE')
  return { selected: kept, lost }
}
