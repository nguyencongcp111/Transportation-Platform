import { useId, type ReactNode } from 'react'
import { formatDuration, formatTime, formatVnd, todayInVietnam } from '@/shared/lib/format'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { RouteLine } from '@/areas/customer/route/RouteLine'
import { amenitiesOf } from '@/areas/customer/trips/compareTrips'
import type { TripDetail } from '@/areas/customer/trips/types'
import classes from './TicketCard.module.css'

export type TicketTrip = Pick<
  TripDetail,
  'origin' | 'destination' | 'departureTime' | 'arrivalTime' | 'durationMinutes'
> &
  /** Missing on a booking while the trip service cannot say. */
  Partial<Pick<TripDetail, 'providerName' | 'vehicleTypeName' | 'seatClasses'>>

export type TicketSeat = {
  tripSeatId: string
  seatCode: string
  seatClassName: string
  price: number
  /** Who sits there, once known. */
  passenger?: string
  ticketCode?: string | null
}

/** The trip and the seats as the ticket they will become. The total is in the bar, or here without a bar. */
export function TicketCard({
  title = 'Vé của bạn',
  trip,
  status,
  note,
  seats,
  total,
  empty = 'Chọn ghế trên sơ đồ, ghế sẽ hiện ở đây.',
}: {
  title?: string
  trip: TicketTrip
  status?: string
  note?: string
  /** In picking order. */
  seats: TicketSeat[]
  total?: { label: string; amount: number }
  /** Instead of the seats while none is picked. */
  empty?: ReactNode
}) {
  const titleId = useId()
  const day = travelDateLabel(todayInVietnam(new Date(trip.departureTime)))
  const { seatClasses } = trip
  const vehicle = [
    trip.vehicleTypeName,
    seatClasses && amenitiesOf({ seatClasses }).join(', '),
  ].filter(Boolean)

  return (
    <section className={classes.ticket} aria-labelledby={titleId}>
      <div className={classes.head}>
        <h2 id={titleId} className={classes.title}>
          {title}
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
          {day?.long}
          {trip.providerName && ` · ${trip.providerName}`}
        </p>
        {vehicle.length > 0 && <p className={classes.detail}>{vehicle.join(' · ')}</p>}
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
                    {seat.passenger && <span className={classes.passenger}>{seat.passenger}</span>}
                    {seat.ticketCode && (
                      <span className={classes.code}>
                        Mã vé <strong>{seat.ticketCode}</strong>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              empty && <p className={classes.empty}>{empty}</p>
            )}
            <p className={classes.detail} aria-live="polite">
              {note}
            </p>
            {total && (
              <p className={classes.total}>
                {total.label} <strong>{formatVnd(total.amount)}</strong>
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
