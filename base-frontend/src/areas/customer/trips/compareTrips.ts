import type { TripSearchItem } from './types'

export const MAX_COMPARE = 3

/** Amenities of every seat class of the trip, each named once; the API joins them with commas. */
export const amenitiesOf = (trip: Pick<TripSearchItem, 'seatClasses'>): string[] => [
  ...new Set(
    trip.seatClasses
      .flatMap((c) => c.amenities?.split(',') ?? [])
      .map((name) => name.trim())
      .filter(Boolean),
  ),
]

/** Trips with the lowest value; none when all are equal, since then nothing stands out. */
function lowest(trips: TripSearchItem[], value: (trip: TripSearchItem) => number): string[] {
  const best = Math.min(...trips.map(value))
  const winners = trips.filter((t) => value(t) === best)
  return winners.length === trips.length ? [] : winners.map((t) => t.tripId)
}

export const highlights = (trips: TripSearchItem[]) => ({
  cheapest: lowest(trips, (t) => t.priceFrom),
  fastest: lowest(trips, (t) => t.durationMinutes),
})
