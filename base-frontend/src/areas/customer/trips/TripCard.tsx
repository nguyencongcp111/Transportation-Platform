import { Button, Checkbox, VisuallyHidden } from '@mantine/core'
import { Link } from 'react-router'
import { formatDuration, formatShortDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { usePhone } from '@/shared/lib/usePhone'
import { RouteLine } from '@/areas/customer/route/RouteLine'
import { amenitiesOf } from './compareTrips'
import classes from './TripCard.module.css'
import { FROM_RESULTS, tripDetailUrl } from './tripLinks'
import type { TripSearchItem } from './types'

type Props = {
  trip: TripSearchItem
  passengers: number | null
  compared: boolean
  /** The comparison is full; a trip already in it can still be taken out. */
  compareFull: boolean
  onCompareChange: (compared: boolean) => void
}

/** One trip. A phone leaves out what the route bar says already and the fare of each class. */
export function TripCard({ trip, passengers, compared, compareFull, onCompareChange }: Props) {
  const phone = usePhone()
  const amenities = amenitiesOf(trip).join(', ')
  const duration = formatDuration(trip.durationMinutes)
  const seats = trip.availabilityKnown
    ? `Còn ${trip.availableSeats ?? 0} ghế`
    : phone
      ? 'Chưa rõ ghế'
      : 'Chưa rõ số ghế trống'

  return (
    <article className={classes.card}>
      <div className={classes.times}>
        <time className={classes.time} dateTime={trip.departureTime}>
          {formatTime(trip.departureTime)}
        </time>
        <RouteLine className={classes.line} />
        {phone && (
          <span className={classes.shortDuration}>
            <span aria-hidden>{formatShortDuration(trip.durationMinutes)}</span>
            <VisuallyHidden>{duration}</VisuallyHidden>
          </span>
        )}
        <time className={classes.time} dateTime={trip.arrivalTime}>
          {formatTime(trip.arrivalTime)}
        </time>
        {!phone && (
          <>
            <span className={classes.small}>{trip.origin.name}</span>
            <span className={classes.duration}>{duration}</span>
            <span className={classes.small}>{trip.destination.name}</span>
          </>
        )}
      </div>
      <div className={classes.info}>
        <h2 className={classes.provider}>
          <span>{trip.providerName}</span>
          {trip.vehicleCategory === 'LIMOUSINE' && <span className={classes.badge}>Limousine</span>}
        </h2>
        <p className={classes.small}>
          {trip.vehicleTypeName}
          {phone && amenities && ` · ${amenities}`}
        </p>
        {!phone && amenities && <p className={classes.small}>{amenities}</p>}
      </div>
      <Checkbox
        className={classes.compare}
        classNames={{ body: classes.compareBody, label: classes.compareLabel }}
        label="So sánh"
        aria-label={`So sánh ${trip.providerName} ${formatTime(trip.departureTime)}`}
        checked={compared}
        disabled={compareFull && !compared}
        onChange={(e) => onCompareChange(e.currentTarget.checked)}
      />
      <div className={classes.price}>
        <p className={classes.priceFrom}>từ {formatVnd(trip.priceFrom)}</p>
        {!phone &&
          trip.seatClasses.map((c) => (
            <p key={c.seatClassId} className={classes.small}>
              {c.name} {formatVnd(c.price)}
            </p>
          ))}
        <p className={classes.seats}>{seats}</p>
      </div>
      <Button
        variant="filled"
        className={classes.action}
        component={Link}
        to={tripDetailUrl(trip, passengers)}
        state={FROM_RESULTS}
      >
        Đặt vé
      </Button>
    </article>
  )
}
