import type { ReactNode } from 'react'
import { formatDate, formatTime } from '@/shared/lib/format'
import { usePhone } from '@/shared/lib/usePhone'
import { RouteName } from '@/areas/customer/route/RouteLine'
import { BackLink } from './BackLink'
import { BackToResults } from './BackToResults'
import classes from './BookingHeader.module.css'
import { BookingSteps } from './BookingSteps'

type Props = {
  trip: {
    origin: { name: string }
    destination: { name: string }
    departureTime: string
    /** Missing while the trip service cannot say. */
    providerName?: string
  }
  /** The step of booking this trip; without one there is room for `aside`. */
  step?: 1 | 2 | 3
  aside?: ReactNode
  /** The results when missing. */
  back?: { to: string; label: string }
}

/** Way back, the route and the step. On a phone it replaces the site's header and stays on top. */
export function BookingHeader({ trip, step, aside, back }: Props) {
  const phone = usePhone()
  return (
    <header className={classes.header}>
      {back ? <BackLink {...back} /> : <BackToResults />}
      <h1 className={classes.route}>
        <RouteName from={trip.origin.name} to={trip.destination.name} short={phone} />
      </h1>
      {step ? <BookingSteps active={step} /> : <div className={classes.aside}>{aside}</div>}
      {phone && (
        <p className={classes.trip}>
          {formatTime(trip.departureTime)}, {formatDate(trip.departureTime).slice(0, 5)}
          {trip.providerName && ` · ${trip.providerName}`}
        </p>
      )}
    </header>
  )
}
