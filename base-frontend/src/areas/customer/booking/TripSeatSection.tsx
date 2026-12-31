import { Button } from '@mantine/core'
import { Link, useLocation, useNavigate } from 'react-router'
import { getErrorMessage } from '@/shared/api/ApiError'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { Message } from '@/areas/customer/message/Message'
import { lastSearchUrl } from '@/areas/customer/trips/lastSearch'
import type { TripDetail } from '@/areas/customer/trips/types'
import { bookingUrl, detailsUrl } from './bookingLinks'
import { CustomerSeatMap } from './CustomerSeatMap'
import { ReleaseSeatsPopup } from './ReleaseSeatsPopup'
import { SeatNotice } from './SeatNotice'
import { SeatPageSkeleton } from './SeatPageSkeleton'
import { SeatSelectionBar } from './SeatSelectionBar'
import { TicketCard } from './TicketCard'
import { ticketState } from './ticketState'
import classes from './TripSeatSection.module.css'
import { useSeatBooking, type SeatBooking } from './useSeatBooking'

type Props = {
  trip: TripDetail
  /** How many the customer searched for, when known. */
  passengers: number | null
}

/** Step 1 of booking on screen: the seat map, the ticket it fills in, and the bar with the next step. */
export function TripSeatSection({ trip, passengers }: Props) {
  const booking = useSeatBooking(trip.tripId)

  switch (booking.status) {
    case 'loading':
      return <SeatPageSkeleton label="Đang tải sơ đồ ghế" />
    case 'missing':
      return (
        <div className={classes.columns} data-no-bar>
          <EmptyState
            title="Chuyến này chưa mở chọn ghế"
            titleOrder={2}
            description="Nhà xe chưa mở bán vé cho chuyến này trên nền tảng."
            action={
              <Button component={Link} to={lastSearchUrl()} variant="default">
                Tìm chuyến khác
              </Button>
            }
          />
          <div className={classes.ticket}>
            <TicketCard
              trip={trip}
              status="Chưa mở bán"
              note="Chuyến này chưa bán vé trên nền tảng."
              seats={[]}
              empty={null}
            />
          </div>
        </div>
      )
    case 'error':
      return (
        <div className={classes.columns} data-no-bar>
          <ErrorFallback
            title="Chưa tải được sơ đồ ghế"
            message={getErrorMessage(booking.error)}
            onRetry={booking.retry}
          />
          <div className={classes.ticket}>
            <TicketCard trip={trip} seats={[]} empty={null} />
          </div>
        </div>
      )
    case 'ready':
      return <ReadySeats trip={trip} passengers={passengers} booking={booking} />
  }
}

function ReadySeats({
  trip,
  passengers,
  booking,
}: Props & { booking: Extract<SeatBooking, { status: 'ready' }> }) {
  const { map, selected, notice, hold, holding, releasing, stale, pendingBookingId } = booking
  const navigate = useNavigate()
  const { search } = useLocation()
  const seatOf = new Map(map.seats.map((s) => [s.tripSeatId, s]))
  const seats = selected.flatMap((id) => seatOf.get(id) ?? [])

  const message = pendingBookingId ? (
    <Message tone="warning">Bạn có đơn đang chờ thanh toán.</Message>
  ) : !map.onSale ? (
    <Message tone="neutral">
      Chuyến đã ngừng bán vé.{hold && ' Các ghế bạn đang giữ vẫn còn hiệu lực.'}
    </Message>
  ) : notice ? (
    <SeatNotice notice={notice} onClose={booking.dismiss} onSignIn={booking.signIn} />
  ) : null

  const next = pendingBookingId
    ? { label: 'Thanh toán tiếp', onClick: () => void navigate(bookingUrl(pendingBookingId)) }
    : booking.holdsSelection
      ? {
          label: 'Tiếp tục',
          disabled: releasing,
          onClick: () => void navigate(detailsUrl(trip.tripId, search)),
        }
      : {
          label: hold ? 'Giữ lại' : 'Tiếp tục',
          disabled: !booking.canHold,
          loading: holding,
          onClick: booking.holdSelected,
        }

  return (
    <>
      <div className={classes.columns} data-holding={hold !== null || undefined}>
        <CustomerSeatMap
          seats={map.seats}
          selected={selected}
          onToggle={booking.toggle}
          disabled={!map.onSale}
          locked={holding || pendingBookingId !== null}
          dimmed={pendingBookingId !== null}
          notice={
            stale || message ? (
              <div className={classes.messages}>
                {stale && (
                  <Message tone="warning">
                    Không cập nhật được tình trạng ghế, đang thử lại…
                  </Message>
                )}
                {message}
              </div>
            ) : null
          }
        />
        <div className={classes.ticket}>
          <TicketCard
            trip={trip}
            {...ticketState({ hold, selected: seats, notice, onSale: map.onSale })}
            seats={seats}
            empty={map.onSale ? undefined : null}
          />
        </div>
      </div>
      <SeatSelectionBar
        seats={map.seats}
        selected={selected}
        passengers={passengers}
        secondsLeft={booking.secondsLeft}
        clockLabel={pendingBookingId ? 'Thanh toán trong' : undefined}
        next={next}
        secondary={
          hold &&
          !pendingBookingId && (
            <ReleaseSeatsPopup
              seats={hold.seats}
              busy={releasing || holding}
              onRelease={booking.release}
            />
          )
        }
      />
    </>
  )
}
