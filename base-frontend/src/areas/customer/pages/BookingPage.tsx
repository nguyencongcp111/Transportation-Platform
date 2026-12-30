import { Button, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { getErrorMessage, isNotFound } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { BackLink } from '@/areas/customer/booking/BackLink'
import { BookingHeader } from '@/areas/customer/booking/BookingHeader'
import { MY_BOOKINGS } from '@/areas/customer/booking/bookingLinks'
import { useBooking, useStartPayment } from '@/areas/customer/booking/order/api'
import { BookingConfirmed } from '@/areas/customer/booking/order/BookingConfirmed'
import { BookingEnded } from '@/areas/customer/booking/order/BookingEnded'
import { bookingStage, STAGE_TITLE } from '@/areas/customer/booking/order/bookingStage'
import { BookingTicket } from '@/areas/customer/booking/order/BookingTicket'
import { PaymentPanel } from '@/areas/customer/booking/order/PaymentPanel'
import { RequireCustomer } from '@/areas/customer/booking/order/RequireCustomer'
import type { Booking } from '@/areas/customer/booking/order/types'
import { SeatPageSkeleton } from '@/areas/customer/booking/SeatPageSkeleton'
import layout from '@/areas/customer/booking/TripSeatSection.module.css'
import { useCountdown } from '@/areas/customer/booking/useCountdown'
import { useTripDetail } from '@/areas/customer/trips/api'
import classes from './BookingPages.module.css'

const HOME = { to: '/', label: 'Trang chủ' }

/** Step 3 of booking a trip: pay, then see how it went. The page stays the booking's address afterwards. */
export function BookingPage() {
  const { bookingId = '' } = useParams()
  return (
    <RequireCustomer>
      {() => <LoadedBooking key={bookingId} bookingId={bookingId} />}
    </RequireCustomer>
  )
}

function LoadedBooking({ bookingId }: { bookingId: string }) {
  const query = useBooking(bookingId)
  if (query.isPending) return <SeatPageSkeleton label="Đang tải đơn" withHeader />
  if (isNotFound(query.error)) {
    return (
      <EmptyState
        title="Không tìm thấy đơn"
        titleOrder={1}
        description="Đường dẫn không đúng, hoặc đơn thuộc về một tài khoản khác."
        action={
          <Button component={Link} to="/" variant="default">
            Về trang chủ
          </Button>
        }
      />
    )
  }
  // A failed reload in the background keeps the page: the QR code may be in use right now.
  if (!query.data) {
    return (
      <>
        <BackLink {...HOME} />
        <ErrorFallback
          titleOrder={1}
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      </>
    )
  }
  return <BookingView booking={query.data} />
}

function BookingView({ booking }: { booking: Booking }) {
  const { tripId, pickup, dropoff, payment } = booking
  const waiting = booking.status === 'PENDING_PAYMENT'
  const secondsLeft = useCountdown(waiting ? booking.payDeadline : null) ?? 0
  // Only for the provider and the vehicle; the page works without them.
  const trip = useTripDetail(tripId, pickup.stopId, dropoff.stopId).data
  const start = useStartPayment(booking.bookingId)

  // Coming from step 2 the QR code is what the customer expects; later attempts are theirs to make.
  const { mutate: startPayment } = start
  const started = useRef(false)
  const needsPayment = waiting && payment === null && secondsLeft > 0
  useEffect(() => {
    if (!needsPayment || started.current) return
    started.current = true
    startPayment()
  }, [needsPayment, startPayment])

  const stage = bookingStage(booking, {
    secondsLeft,
    starting: start.isPending,
    startFailed: start.isError,
  })
  const title = STAGE_TITLE[stage]
  // Also tells the customer who is still looking at the bank's tab.
  usePageTitle(title.replace(/\.$/, ''))

  return (
    <div className={classes.page}>
      <BookingHeader
        trip={{
          origin: pickup,
          destination: dropoff,
          departureTime: pickup.time,
          providerName: trip?.providerName,
        }}
        step={3}
        // A finished booking is looked up again from the list; one being paid came from the search.
        back={waiting ? HOME : MY_BOOKINGS}
      />
      <VisuallyHidden role="status">{title}</VisuallyHidden>
      <div className={layout.columns} data-no-bar>
        {stage === 'confirmed' ? (
          <BookingConfirmed booking={booking} />
        ) : stage === 'expired' || stage === 'cancelled' ? (
          <BookingEnded booking={booking} title={title} />
        ) : (
          <PaymentPanel
            booking={booking}
            stage={stage}
            secondsLeft={secondsLeft}
            error={start.error}
            onRetry={startPayment}
          />
        )}
        <div className={layout.ticket}>
          <BookingTicket booking={booking} trip={trip} />
        </div>
      </div>
    </div>
  )
}
