// /api/bookings (booking-service). Money in VND, integer; times are ISO-8601 UTC.
import type { Page } from '@/areas/customer/trips/types'

export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED'
export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED'

export type BookingStop = { stopId: string; name: string; time: string }

export type BookingItem = {
  tripSeatId: string
  seatCode: string
  seatClassName: string
  passengerName: string
  passengerPhone: string | null
  price: number
  /** Given once the booking is paid. */
  ticketCode: string | null
}

/** One attempt to pay. The QR content is null until the gateway has accepted it. */
export type PaymentResponse = {
  paymentId: string
  method: 'QR'
  amount: number
  status: PaymentStatus
  gatewayTransactionRef: string | null
  qrPayload: string | null
  paySecondsLeft: number
  failureReason: string | null
}

export type RefundResponse = {
  status: 'PENDING' | 'SUCCEEDED' | 'MANUAL_REVIEW'
  reason: 'CUSTOMER_CANCELLATION' | 'TRIP_CANCELLED' | 'LATE_PAYMENT' | 'DUPLICATE_PAYMENT'
  amount: number
}

export type BookingResponse = {
  bookingId: string
  bookingCode: string
  tripId: string
  status: BookingStatus
  departureTime: string
  pickup: BookingStop
  dropoff: BookingStop
  /** In layout order. */
  items: BookingItem[]
  subtotal: number
  discountAmount: number
  totalAmount: number
  createdAt: string
  expiresAt: string
  remainingSeconds: number
  /** Paying closes a little earlier than the booking ends. */
  paySecondsLeft: number
  confirmedAt: string | null
  /** The latest attempt. */
  payment: PaymentResponse | null
  refund: RefundResponse | null
}

/** The tabs of the customer's bookings: still to travel, travelled, and never or no longer travelling. */
export type BookingGroup = 'UPCOMING' | 'PAST' | 'ENDED'

/** A booking in the customer's list. */
export type BookingSummary = Pick<
  BookingResponse,
  | 'bookingId'
  | 'bookingCode'
  | 'status'
  | 'pickup'
  | 'dropoff'
  | 'totalAmount'
  | 'createdAt'
  | 'refund'
> & {
  /** In layout order. */
  seatCodes: string[]
}

export type BookingSummaryPage = Page<BookingSummary>

/** `payDeadline` is on the page's own `performance.now()` clock, like a hold's `deadline`. */
export type Booking = BookingResponse & { payDeadline: number }

export type CreateBookingInput = {
  holdId: string
  pickupStopId: string
  dropoffStopId: string
  passengers: { tripSeatId: string; fullName: string; phone: string | null }[]
}
