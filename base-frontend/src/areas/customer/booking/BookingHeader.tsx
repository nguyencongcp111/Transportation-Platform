import { IconArrowLeft } from '@tabler/icons-react'
import { Link } from 'react-router'
import { formatDate, formatTime } from '@/shared/lib/format'
import { usePhone } from '@/shared/lib/usePhone'
import { RouteName } from '@/areas/customer/route/RouteLine'
import { lastSearchUrl } from '@/areas/customer/trips/lastSearch'
import type { TripDetail } from '@/areas/customer/trips/types'
import classes from './BookingHeader.module.css'
import { BookingSteps } from './BookingSteps'

/** Way back, the route and the step. On a phone it replaces the site's header and stays on top. */
export function BookingHeader({ trip }: { trip: TripDetail }) {
  const phone = usePhone()
  const back = 'Kết quả tìm chuyến'
  return (
    <header className={classes.header}>
      <Link to={lastSearchUrl()} className={classes.back} aria-label={back}>
        <IconArrowLeft size={phone ? 22 : 18} stroke={1.8} aria-hidden />
        {!phone && back}
      </Link>
      <h1 className={classes.route}>
        <RouteName from={trip.origin.name} to={trip.destination.name} short={phone} />
      </h1>
      <BookingSteps active={1} />
      {phone && (
        <p className={classes.trip}>
          {formatTime(trip.departureTime)}, {formatDate(trip.departureTime).slice(0, 5)} ·{' '}
          {trip.providerName}
        </p>
      )}
    </header>
  )
}
