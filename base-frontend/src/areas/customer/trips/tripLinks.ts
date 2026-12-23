import type { TripSearchItem } from './types'

export const tripDetailUrl = (trip: TripSearchItem) =>
  `/trips/${trip.tripId}?${new URLSearchParams({
    origin: trip.origin.stopId,
    destination: trip.destination.stopId,
  })}`
