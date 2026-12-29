import { useEffect } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import type { AuthUser } from '@/shared/auth'
import { isNotFound } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { useCurrentHold, useReleaseSeats } from '@/areas/customer/booking/api'
import { bookingUrl, HOLD_ENDED, seatsUrl } from '@/areas/customer/booking/bookingLinks'
import { useCreateBooking } from '@/areas/customer/booking/order/api'
import { pendingBookingFrom } from '@/areas/customer/booking/order/bookingErrors'
import { DetailsForm } from '@/areas/customer/booking/order/DetailsForm'
import { RequireCustomer } from '@/areas/customer/booking/order/RequireCustomer'
import { savePendingSelection } from '@/areas/customer/booking/pendingSelection'
import { SeatPageSkeleton } from '@/areas/customer/booking/SeatPageSkeleton'
import { TripProblem } from '@/areas/customer/booking/TripProblem'
import { useCountdown } from '@/areas/customer/booking/useCountdown'
import { useTripDetail } from '@/areas/customer/trips/api'
import { passengersFrom } from '@/areas/customer/trips/searchParams'

/** Step 2 of booking a trip: where to get on and off, who sits where, then a last look. */
export function BookingDetailsPage() {
  usePageTitle('Thông tin hành khách')
  return <RequireCustomer>{(user) => <Details user={user} />}</RequireCustomer>
}

function Details({ user }: { user: AuthUser }) {
  const { tripId = '' } = useParams()
  const { search } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const origin = params.get('origin') ?? ''
  const destination = params.get('destination') ?? ''

  const trip = useTripDetail(tripId, origin, destination)
  const current = useCurrentHold(tripId, true)
  const creating = useCreateBooking()
  const releasing = useReleaseSeats(tripId)
  const hold = current.data
  // Paying closes a little before the hold ends; a booking made after that could not be paid.
  const secondsLeft = useCountdown(hold && !hold.bookingId ? hold.payDeadline : null)

  /** Too late to pay: gives the seats back and lets the customer hold the same ones again in step 1. */
  function startOver() {
    if (!hold || !releasing.isIdle) return
    savePendingSelection(
      tripId,
      hold.seats.map((s) => s.tripSeatId),
      hold.seats.map((s) => s.seatCode),
    )
    releasing.mutate(
      { holdId: hold.holdId },
      {
        onSettled: (_, error) => {
          // A booking was made after all; its answer got lost.
          const bookingId = pendingBookingFrom(error)
          void navigate(bookingId ? bookingUrl(bookingId) : seatsUrl(tripId, search), {
            replace: true,
            state: bookingId ? null : HOLD_ENDED,
          })
        },
      },
    )
  }
  const over = secondsLeft !== null && secondsLeft < 0 && !creating.isPending
  useEffect(() => {
    if (over) startOver()
  })

  if (trip.isPending || current.isPending || !releasing.isIdle || over) {
    return <SeatPageSkeleton label="Đang tải" withHeader />
  }
  if (!trip.data || isNotFound(trip.error)) {
    return <TripProblem error={trip.error} onRetry={() => void trip.refetch()} />
  }
  if (hold === undefined) {
    return <TripProblem error={current.error} onRetry={() => void current.refetch()} />
  }
  if (!hold) return <Navigate replace to={seatsUrl(tripId, search)} />
  if (hold.bookingId) return <Navigate replace to={bookingUrl(hold.bookingId)} />

  return (
    <DetailsForm
      key={hold.holdId}
      trip={trip.data}
      hold={hold}
      user={user}
      searched={{ origin, destination, passengers: passengersFrom(params) }}
      secondsLeft={secondsLeft ?? 0}
      creating={creating}
      onHoldEnded={startOver}
    />
  )
}
