import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { currentHoldKey, seatMapKey } from '@/areas/customer/booking/api'
import { steadyDeadline } from '@/areas/customer/booking/deadline'
import type { SeatHold } from '@/areas/customer/booking/types'
import { apiFetch } from '@/shared/api/client'
import type {
  Booking,
  BookingGroup,
  BookingResponse,
  BookingSummaryPage,
  CreateBookingInput,
  PaymentResponse,
} from './types'

const bookingKey = (bookingId: string) => ['bookings', bookingId]
// The booking pages show every error themselves; no extra toast.
const handledByPage = { errorHandledByPage: true }

/** The payment gateway may report up to 15 minutes late; after that nothing more is expected. */
const LATE_MONEY_MS = 20 * 60_000

/** How soon to ask again: often while money is on its way in or out, not at all once nothing can change. */
export function bookingRefreshMs(
  booking: BookingResponse | undefined,
  wallClock = Date.now(),
): number | false {
  if (booking?.status === 'PENDING_PAYMENT') return 2_000
  if (booking?.refund?.status === 'PENDING') return 5_000
  const mayStillBePaid =
    booking?.status === 'EXPIRED' &&
    booking.payment?.status === 'PENDING' &&
    booking.payment.gatewayTransactionRef !== null &&
    wallClock < Date.parse(booking.expiresAt) + LATE_MONEY_MS
  return mayStillBePaid ? 5_000 : false
}

function receiveBooking(client: QueryClient, answer: BookingResponse): Booking {
  const previous = client.getQueryData<Booking>(bookingKey(answer.bookingId))
  if (answer.status !== 'PENDING_PAYMENT') {
    // Otherwise the seat page would open on the old hold, and say it ran out even when its seats were bought.
    client.setQueryData<SeatHold | null>(currentHoldKey(answer.tripId), (hold) =>
      hold?.bookingId === answer.bookingId ? null : hold,
    )
  }
  return {
    ...answer,
    payDeadline: steadyDeadline(
      previous?.payDeadline ?? null,
      answer.paySecondsLeft,
      performance.now(),
    ),
  }
}

export function useBooking(bookingId: string) {
  const client = useQueryClient()
  return useQuery({
    queryKey: bookingKey(bookingId),
    queryFn: async () =>
      receiveBooking(
        client,
        await apiFetch<BookingResponse>(`/bookings/${encodeURIComponent(bookingId)}`),
      ),
    refetchInterval: (query) => bookingRefreshMs(query.state.data),
    refetchOnWindowFocus: true,
    staleTime: 0,
    meta: handledByPage,
  })
}

const BOOKINGS_PER_PAGE = 10

/** One tab of the customer's bookings. A booking moves between tabs on its own, so each visit asks again. */
export function useMyBookings(group: BookingGroup) {
  return useInfiniteQuery({
    queryKey: ['my-bookings', group],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({
        group,
        page: String(pageParam),
        size: String(BOOKINGS_PER_PAGE),
      })
      return apiFetch<BookingSummaryPage>(`/bookings?${query}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    refetchOnWindowFocus: true,
    staleTime: 0,
    meta: handledByPage,
  })
}

/** Turns the hold into a booking. Repeating it with the same key answers with the same booking. */
export function useCreateBooking() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: CreateBookingInput }) =>
      apiFetch<BookingResponse>('/bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: input,
      }),
    onSuccess: (answer) => {
      client.setQueryData<Booking>(bookingKey(answer.bookingId), receiveBooking(client, answer))
      void client.invalidateQueries({ queryKey: currentHoldKey(answer.tripId) })
      void client.invalidateQueries({ queryKey: seatMapKey(answer.tripId) })
    },
    meta: handledByPage,
  })
}

/** Starts a payment, or gets the one still waiting. Success and failure both change the booking. */
export function useStartPayment(bookingId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<PaymentResponse>(`/bookings/${encodeURIComponent(bookingId)}/payments`, {
        method: 'POST',
        body: { method: 'QR' },
      }),
    onSettled: () => client.invalidateQueries({ queryKey: bookingKey(bookingId) }),
    meta: handledByPage,
  })
}
