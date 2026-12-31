// GET /api/trips/{tripId}/seats (booking-service). Money in VND, integer.

/** What a customer sees: a seat held by someone whose hold has expired is AVAILABLE again. */
export type SeatStatus = 'AVAILABLE' | 'HELD' | 'SOLD'

export type TripSeatView = {
  tripSeatId: string
  seatCode: string
  deck: number
  rowNo: number
  colNo: number
  seatClassId: string
  seatClassName: string
  price: number
  status: SeatStatus
}

export type TripSeatMap = {
  tripId: string
  inventoryStatus: 'OPEN' | 'SALE_CLOSED' | 'CANCELLED'
  /** False once the trip stops selling (closed, cancelled, or less than 30 minutes before departure). */
  onSale: boolean
  maxSeatsPerBooking: number
  /** In layout order: deck, then row, then column. */
  seats: TripSeatView[]
}

export type HeldSeat = {
  tripSeatId: string
  seatCode: string
  seatClassName: string
  price: number
}

/** POST /api/holds and GET /api/holds/current: the signed-in customer's live hold on one trip. */
export type SeatHoldResponse = {
  holdId: string
  tripId: string
  expiresAt: string
  /** Whole seconds left when the server answered. */
  remainingSeconds: number
  /** In layout order. */
  seats: HeldSeat[]
  subtotal: number
  /** Paying closes a little earlier than the hold ends. */
  paySecondsLeft: number
  /** The booking these seats wait in for payment; null before there is one. */
  bookingId: string | null
}

/** The deadlines are on the page's own `performance.now()` clock, so a wrong device clock does not matter. */
export type SeatHold = SeatHoldResponse & { deadline: number; payDeadline: number }
