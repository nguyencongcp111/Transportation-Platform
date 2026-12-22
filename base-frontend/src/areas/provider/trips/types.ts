export type TripStatus =
  'DRAFT' | 'ON_SALE' | 'SALE_CLOSED' | 'DEPARTED' | 'COMPLETED' | 'CANCELLING' | 'CANCELLED'

type TripBase = {
  tripId: string
  scheduleId: string | null
  status: TripStatus
  editable: boolean
  /** Opening started but booking-service has not confirmed it: the trip is frozen until a retry. */
  openingPending: boolean
  routeId: string
  routeName: string
  vehicleId: string
  plate: string
  /** Local (Vietnam) date yyyy-MM-dd and time HH:mm. */
  departureDate: string
  departureTime: string
  departureAt: string
  arrivalAt: string
}

export type TripSummary = TripBase & { priceFrom: number | null }

export type Fare = { seatClassId: string; seatClassName: string; price: number }
export type Trip = TripBase & { fares: Fare[] }

export type FareInput = { seatClassId: string; price: number }

export type TripInput = {
  routeId: string
  vehicleId: string
  departureDate: string
  departureTime: string
  fares: FareInput[]
}

export type ScheduleInput = {
  routeId: string
  vehicleId: string
  departureTime: string
  startDate: string
  endDate: string
  /** 1 = Monday … 7 = Sunday */
  daysOfWeek: number[]
  fares: FareInput[]
}

export type Schedule = { scheduleId: string; tripCount: number; dates: string[] }

export type TripFilter = {
  from: string
  to: string
  routeId?: string
  status?: string
  scheduleId?: string
  page: number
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

export const TRIP_STATUS: Record<TripStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Nháp', color: 'gray' },
  ON_SALE: { label: 'Đang bán', color: 'green' },
  SALE_CLOSED: { label: 'Đã đóng bán', color: 'yellow' },
  DEPARTED: { label: 'Đã khởi hành', color: 'blue' },
  COMPLETED: { label: 'Hoàn thành', color: 'teal' },
  CANCELLING: { label: 'Đang huỷ', color: 'orange' },
  CANCELLED: { label: 'Đã huỷ', color: 'red' },
}
