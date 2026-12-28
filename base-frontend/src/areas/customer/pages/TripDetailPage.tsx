import { Button } from '@mantine/core'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { BackToResults } from '@/areas/customer/booking/BackToResults'
import { BookingHeader } from '@/areas/customer/booking/BookingHeader'
import { SeatPageSkeleton } from '@/areas/customer/booking/SeatPageSkeleton'
import { TripSeatSection } from '@/areas/customer/booking/TripSeatSection'
import { useTripDetail } from '@/areas/customer/trips/api'
import { passengersFrom } from '@/areas/customer/trips/searchParams'
import classes from './TripDetailPage.module.css'

/** The booking page of one trip ("Đặt vé"): step 1 picks seats; pick-up/drop-off and payment follow. */
export function TripDetailPage() {
  usePageTitle('Chọn ghế')
  const { tripId = '' } = useParams()
  const [params] = useSearchParams()
  const query = useTripDetail(tripId, params.get('origin') ?? '', params.get('destination') ?? '')

  if (query.isPending) return <SeatPageSkeleton label="Đang tải chuyến" withHeader />
  const gone = query.error instanceof ApiError && query.error.status === 404
  // A failed reload in the background keeps the page: leaving it would drop the picked seats.
  if (query.isError && (gone || !query.data)) {
    return gone ? (
      <EmptyState
        title="Không tìm thấy chuyến"
        titleOrder={1}
        description="Chuyến có thể đã ngừng bán hoặc đường dẫn không đúng."
        action={
          <Button component={Link} to="/" variant="default">
            Tìm chuyến khác
          </Button>
        }
      />
    ) : (
      <>
        {/* A phone has no other way out here: the site's header and navigation are hidden. */}
        <BackToResults />
        <ErrorFallback
          titleOrder={1}
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      </>
    )
  }

  const trip = query.data
  return (
    <div className={classes.page}>
      <BookingHeader trip={trip} />
      <TripSeatSection key={trip.tripId} trip={trip} passengers={passengersFrom(params)} />
    </div>
  )
}
