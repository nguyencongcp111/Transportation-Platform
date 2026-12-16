export type StopSuggestion = { stopId: string; name: string; province: string | null }

export type StopRef = { stopId: string; name: string }

export type TripSearchItem = {
  tripId: string
  providerId: string
  providerName: string
  routeName: string
  origin: StopRef
  destination: StopRef
  departureTime: string
  arrivalTime: string
  durationMinutes: number
  priceFrom: number
  /** Absent when booking-service could not answer. */
  availableSeats?: number | null
  availabilityKnown: boolean
}

export type Page<T> = {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export type SeatClassFare = {
  seatClassId: string
  name: string
  amenities: string | null
  price: number
}

export type StopPoint = { stopId: string; name: string; time: string }

export type TripDetail = {
  tripId: string
  providerName: string
  vehicleTypeName: string
  routeName: string
  origin: StopRef
  destination: StopRef
  departureTime: string
  arrivalTime: string
  durationMinutes: number
  seatClasses: SeatClassFare[]
  pickupPoints: StopPoint[]
  dropoffPoints: StopPoint[]
  availableSeats?: number | null
  availabilityKnown: boolean
}

export type TripSearchParams = {
  origin: string
  destination: string
  date: string
  passengers: number
}
