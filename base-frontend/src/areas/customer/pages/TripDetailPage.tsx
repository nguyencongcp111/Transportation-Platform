import { useParams, useSearchParams } from 'react-router'
import { isNotFound } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { BookingHeader } from '@/areas/customer/booking/BookingHeader'
import { SeatPageSkeleton } from '@/areas/customer/booking/SeatPageSkeleton'
import { TripProblem } from '@/areas/customer/booking/TripProblem'
import { TripSeatSection } from '@/areas/customer/booking/TripSeatSection'
import { useTripDetail } from '@/areas/customer/trips/api'
import { passengersFrom } from '@/areas/customer/trips/searchParams'
import classes from './BookingPages.module.css'

/** Step 1 of booking a trip ("Đặt vé"): pick seats and hold them. */
export function TripDetailPage() {
  usePageTitle('Chọn ghế')
  const { tripId = '' } = useParams()
  const [params] = useSearchParams()
  const query = useTripDetail(tripId, params.get('origin') ?? '', params.get('destination') ?? '')

  if (query.isPending) return <SeatPageSkeleton label="Đang tải chuyến" withHeader />
  // A failed reload in the background keeps the page: leaving it would drop the picked seats.
  if (!query.data || isNotFound(query.error)) {
    return <TripProblem error={query.error} onRetry={() => void query.refetch()} />
  }

  const trip = query.data
  return (
    <div className={classes.page}>
      <BookingHeader trip={trip} step={1} />
      <TripSeatSection key={trip.tripId} trip={trip} passengers={passengersFrom(params)} />
    </div>
  )
}
