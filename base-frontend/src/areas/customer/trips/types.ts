export type StopSuggestion = {
  stopId: string
  name: string
  ward: string | null
  province: string | null
}

export type StopRef = { stopId: string; name: string }

export type VehicleCategory = 'COACH' | 'LIMOUSINE'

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
  vehicleTypeName: string
  vehicleCategory: VehicleCategory
  /** Cheapest first. */
  seatClasses: SeatClassFare[]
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

/** What the search holds before the optional filters. */
export type TripFacets = {
  totalTrips: number
  providers: { providerId: string; name: string; tripCount: number }[]
  priceMin: number | null
  priceMax: number | null
}

export type SearchPage = Page<TripSearchItem> & { facets: TripFacets }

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
