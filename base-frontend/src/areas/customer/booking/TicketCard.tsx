import { useId, type ReactNode } from 'react'
import { formatDuration, formatTime, formatVnd, todayInVietnam } from '@/shared/lib/format'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { RouteLine } from '@/areas/customer/route/RouteLine'
import { amenitiesOf } from '@/areas/customer/trips/compareTrips'
import type { TripDetail } from '@/areas/customer/trips/types'
import classes from './TicketCard.module.css'
import type { TripSeatView } from './types'

/** "Vé của bạn": the trip and the picked seats as the ticket they will become. The total is in the bar. */
export function TicketCard({
  trip,
  status,
  note,
  seats,
  empty = 'Chọn ghế trên sơ đồ, ghế sẽ hiện ở đây.',
}: {
  trip: TripDetail
  status?: string
  note?: string
  /** In picking order. */
  seats: TripSeatView[]
  /** Instead of the seats while none is picked. */
  empty?: ReactNode
}) {
  const titleId = useId()
  const day = travelDateLabel(todayInVietnam(new Date(trip.departureTime)))
  const amenities = amenitiesOf(trip).join(', ')

  return (
    <section className={classes.ticket} aria-labelledby={titleId}>
      <div className={classes.head}>
        <h2 id={titleId} className={classes.title}>
          Vé của bạn
        </h2>
        <span className={classes.status}>{status}</span>
      </div>
      <div className={classes.trip}>
        <div className={classes.times}>
          <time dateTime={trip.departureTime}>{formatTime(trip.departureTime)}</time>
          <RouteLine />
          <time dateTime={trip.arrivalTime}>{formatTime(trip.arrivalTime)}</time>
          <span>{trip.origin.name}</span>
          <span className={classes.duration}>{formatDuration(trip.durationMinutes)}</span>
          <span>{trip.destination.name}</span>
        </div>
        <p className={classes.detail}>
          {day?.long} · {trip.providerName}
        </p>
        <p className={classes.detail}>
          {trip.vehicleTypeName}
          {amenities && ` · ${amenities}`}
        </p>
      </div>
      {(seats.length > 0 || empty || note) && (
        <>
          <div className={classes.tear} aria-hidden />
          <div className={classes.stub}>
            {seats.length > 0 ? (
              <ul className={classes.seats}>
                {seats.map((seat) => (
                  <li key={seat.tripSeatId}>
                    <strong>{seat.seatCode}</strong>
                    <span className={classes.seatClass}>{seat.seatClassName}</span>
                    <span className={classes.price}>{formatVnd(seat.price)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              empty && <p className={classes.empty}>{empty}</p>
            )}
            <p className={classes.detail} aria-live="polite">
              {note}
            </p>
          </div>
        </>
      )}
    </section>
  )
}
