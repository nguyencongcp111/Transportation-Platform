import type { TripSearchItem } from './types'

/** `passengers`: how many the customer searched for, when known; the booking page counts seats against it. */
export const tripDetailUrl = (trip: TripSearchItem, passengers: number | null) =>
  `/trips/${trip.tripId}?${new URLSearchParams({
    origin: trip.origin.stopId,
    destination: trip.destination.stopId,
    ...(passengers !== null && { passengers: String(passengers) }),
  })}`

/** Navigation state of the links from the results to a trip: one step back is the list, where it was. */
export const FROM_RESULTS = { fromResults: true }

export const cameFromResults = (state: unknown) =>
  (state as Partial<typeof FROM_RESULTS> | null)?.fromResults === true
