import { STOP_A, STOP_B } from '@/areas/customer/trips/testData'
import type {
  BookingItem,
  BookingResponse,
  BookingSummary,
  BookingSummaryPage,
  PaymentResponse,
} from './types'

export function bookingItem(seatCode: string, overrides: Partial<BookingItem> = {}): BookingItem {
  return {
    tripSeatId: `seat-${seatCode}`,
    seatCode,
    seatClassName: 'Giường nằm tầng dưới',
    passengerName: 'Nguyễn Văn An',
    passengerPhone: '0901234567',
    price: 250000,
    ticketCode: null,
    ...overrides,
  }
}

/** A booking of A01 and A02 that waits for payment. Same trip as `detail()` in trips/testData. */
export function bookingResponse(overrides: Partial<BookingResponse> = {}): BookingResponse {
  const items = overrides.items ?? [
    bookingItem('A01'),
    bookingItem('A02', { passengerName: 'Trần Thị Bình', passengerPhone: null }),
  ]
  const totalAmount = items.reduce((sum, item) => sum + item.price, 0)
  return {
    bookingId: 'booking-1',
    bookingCode: 'XK7M2Q9P',
    tripId: '11111111-1111-1111-1111-111111111111',
    status: 'PENDING_PAYMENT',
    departureTime: '2026-12-17T01:00:00Z',
    pickup: { stopId: STOP_A.stopId, name: STOP_A.name, time: '2026-12-17T01:00:00Z' },
    dropoff: { stopId: STOP_B.stopId, name: STOP_B.name, time: '2026-12-17T03:30:00Z' },
    items,
    subtotal: totalAmount,
    discountAmount: 0,
    totalAmount,
    createdAt: '2026-12-16T03:00:00Z',
    expiresAt: '2026-12-16T03:10:00Z',
    remainingSeconds: 600,
    paySecondsLeft: 540,
    confirmedAt: null,
    payment: null,
    refund: null,
    ...overrides,
  }
}

export function paymentResponse(overrides: Partial<PaymentResponse> = {}): PaymentResponse {
  return {
    paymentId: 'payment-1',
    method: 'QR',
    amount: 500000,
    status: 'PENDING',
    gatewayTransactionRef: 'SIM-1',
    qrPayload: 'http://localhost:5173/bank-simulator/SIM-1',
    paySecondsLeft: 540,
    failureReason: null,
    ...overrides,
  }
}

/** `bookingResponse()` once it is paid: each passenger has a ticket. */
export function paidBooking(overrides: Partial<BookingResponse> = {}): BookingResponse {
  return bookingResponse({
    status: 'CONFIRMED',
    confirmedAt: '2026-12-16T03:02:00Z',
    payment: paymentResponse({ status: 'SUCCEEDED' }),
    items: [
      bookingItem('A01', { ticketCode: 'VE4K9TQ2XM7R' }),
      bookingItem('A02', {
        passengerName: 'Trần Thị Bình',
        passengerPhone: null,
        ticketCode: 'VEH8P3WN6YJ5',
      }),
    ],
    ...overrides,
  })
}

/** The same trip as `bookingResponse()`, as the list shows it. */
export function bookingSummary(overrides: Partial<BookingSummary> = {}): BookingSummary {
  const { bookingId, bookingCode, pickup, dropoff, totalAmount, createdAt } = bookingResponse()
  return {
    bookingId,
    bookingCode,
    status: 'CONFIRMED',
    pickup,
    dropoff,
    seatCodes: ['A01', 'A02'],
    totalAmount,
    createdAt,
    refund: null,
    ...overrides,
  }
}

export function summaryPage(
  content: BookingSummary[],
  overrides: Partial<BookingSummaryPage> = {},
): BookingSummaryPage {
  return {
    content,
    page: 0,
    size: 10,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
    ...overrides,
  }
}
