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
