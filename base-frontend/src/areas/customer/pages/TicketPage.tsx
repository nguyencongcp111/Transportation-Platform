import { Button, Skeleton } from '@mantine/core'
import { IconPrinter } from '@tabler/icons-react'
import { Link, Navigate, useParams } from 'react-router'
import { getErrorMessage, isNotFound } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { usePhone } from '@/shared/lib/usePhone'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { BackLink } from '@/areas/customer/booking/BackLink'
import { BookingHeader } from '@/areas/customer/booking/BookingHeader'
import { bookingUrl, MY_BOOKINGS } from '@/areas/customer/booking/bookingLinks'
import { useBooking } from '@/areas/customer/booking/order/api'
import { RequireCustomer } from '@/areas/customer/booking/order/RequireCustomer'
import type { Booking } from '@/areas/customer/booking/order/types'
import { ETicket } from '@/areas/customer/booking/ticket/ETicket'
import { useTripDetail } from '@/areas/customer/trips/api'
import classes from './TicketPage.module.css'

/** What the passengers show when they board: a ticket each, on screen or on paper. */
export function TicketPage() {
  const { bookingId = '' } = useParams()
  return (
    <RequireCustomer loading={<TicketSkeleton />}>
      {() => <LoadedTickets key={bookingId} bookingId={bookingId} />}
    </RequireCustomer>
  )
}

function LoadedTickets({ bookingId }: { bookingId: string }) {
  const query = useBooking(bookingId)
  if (query.isPending) return <TicketSkeleton />
  if (isNotFound(query.error)) {
    return (
      <EmptyState
        title="Không tìm thấy vé"
        titleOrder={1}
        description="Đường dẫn không đúng, hoặc vé thuộc về một tài khoản khác."
        action={
          <Button component={Link} to={MY_BOOKINGS.to} variant="default">
            {MY_BOOKINGS.label}
          </Button>
        }
      />
    )
  }
  // A failed reload in the background keeps the tickets: the driver may be reading one right now.
  if (!query.data) {
    return (
      <>
        <BackLink {...MY_BOOKINGS} />
        <ErrorFallback
          titleOrder={1}
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      </>
    )
  }
  if (query.data.status !== 'CONFIRMED') {
    // An answer kept from the payment page may be older than the payment: wait for the new one.
    if (query.isFetching) return <TicketSkeleton />
    return <Navigate replace to={bookingUrl(bookingId)} />
  }
  // Coming back to the page asks for the booking again, so this is as good as the clock.
  return <Tickets booking={query.data} now={query.dataUpdatedAt} />
}

function Tickets({ booking, now }: { booking: Booking; now: number }) {
  const { bookingCode, tripId, pickup, dropoff, items } = booking
  const phone = usePhone()
  // Only for the provider and the vehicle; the tickets work without them.
  const trip = useTripDetail(tripId, pickup.stopId, dropoff.stopId).data
  // Also the name a browser gives the PDF.
  usePageTitle(`Vé điện tử ${bookingCode}`)
  const count = `${items.length} vé`
  const print = (
    <Button
      variant="default"
      className={classes.print}
      leftSection={<IconPrinter size={20} stroke={1.6} aria-hidden />}
      onClick={() => window.print()}
    >
      In hoặc lưu PDF
    </Button>
  )
  return (
    <div className={classes.page}>
      <div className={classes.screen}>
        <BookingHeader
          trip={{
            origin: pickup,
            destination: dropoff,
            departureTime: pickup.time,
            providerName: trip?.providerName,
          }}
          aside={phone ? count : print}
          back={MY_BOOKINGS}
        />
      </div>
      <p className={classes.paper}>
        <span className={classes.site}>Transportation Platform</span>
        <span>
          Đơn {bookingCode} · {count}
        </span>
      </p>
      <p className={classes.hint}>
        {!phone && `${count}. `}Mỗi khách đưa mã QR của mình khi lên xe.
      </p>
      <div className={classes.tickets}>
        {items.map((item) => (
          <ETicket
            key={item.tripSeatId}
            booking={booking}
            item={item}
            trip={trip}
            used={now >= Date.parse(dropoff.time)}
          />
        ))}
      </div>
      {phone && print}
    </div>
  )
}

function TicketSkeleton() {
  return (
    <div role="status" aria-label="Đang tải vé" className={classes.page}>
      <Skeleton h={40} maw={420} />
      <div className={classes.tickets}>
        <Skeleton h={310} radius={14} />
      </div>
    </div>
  )
}
