import { Anchor, Button, Center, Divider, Group, Loader, Stack, Text, Title } from '@mantine/core'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import { formatDate, formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { BookingSteps } from '@/areas/customer/booking/BookingSteps'
import { TripSeatSection } from '@/areas/customer/booking/TripSeatSection'
import { useTripDetail } from '@/areas/customer/trips/api'
import { amenitiesOf } from '@/areas/customer/trips/compareTrips'
import type { TripDetail } from '@/areas/customer/trips/types'
import classes from './TripDetailPage.module.css'

/** The booking page of one trip ("Đặt vé"): step 1 picks seats; pick-up/drop-off and payment follow. */
export function TripDetailPage() {
  const { tripId = '' } = useParams()
  const [params] = useSearchParams()
  const query = useTripDetail(tripId, params.get('origin') ?? '', params.get('destination') ?? '')
  const navigate = useNavigate()
  const location = useLocation()
  // Back to the results the customer came from; a link opened directly goes home instead.
  const back = () => (location.key === 'default' ? navigate('/') : navigate(-1))

  if (query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải chuyến" />
      </Center>
    )
  }
  if (query.isError) {
    return query.error instanceof ApiError && query.error.status === 404 ? (
      <EmptyState
        title="Không tìm thấy chuyến"
        description="Chuyến có thể đã ngừng bán hoặc đường dẫn không đúng."
        action={
          <Button component={Link} to="/" variant="light">
            Tìm chuyến khác
          </Button>
        }
      />
    ) : (
      <ErrorFallback message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
    )
  }

  const trip = query.data
  return (
    <>
      <div className={classes.block}>
        <div className={classes.head}>
          <Stack gap={2}>
            <Anchor component="button" type="button" size="sm" fw={600} ta="left" onClick={back}>
              ← Kết quả tìm chuyến
            </Anchor>
            <Title order={1} size="h2">
              {trip.origin.name} → {trip.destination.name}
            </Title>
            <Text size="sm" c="dimmed">
              {trip.providerName} · {formatTime(trip.departureTime)},{' '}
              {formatDate(trip.departureTime)}
            </Text>
          </Stack>
          <BookingSteps active={1} />
        </div>
        <div className={classes.columns}>
          <div className={`${classes.panel} ${classes.seats}`}>
            <TripSeatSection key={trip.tripId} tripId={trip.tripId} />
          </div>
          <TripSummary trip={trip} />
        </div>
      </div>
      {/* Keeps the end of the page clear of the fixed selection bar. */}
      <div className={classes.barSpace} aria-hidden />
    </>
  )
}

function TripSummary({ trip }: { trip: TripDetail }) {
  const amenities = amenitiesOf(trip)
  return (
    <section aria-label="Thông tin chuyến" className={`${classes.panel} ${classes.info}`}>
      <Stack gap="sm">
        <Title order={2} size="h4">
          Thông tin chuyến
        </Title>
        <div>
          <Text fw={600}>{trip.providerName}</Text>
          <Text size="sm" c="dimmed">
            {trip.vehicleTypeName}
          </Text>
        </div>
        <Stack gap={4}>
          <Group gap="sm" wrap="nowrap">
            <Text fz={18} fw={700}>
              {formatTime(trip.departureTime)}
            </Text>
            <Text>{trip.origin.name}</Text>
          </Group>
          <Text size="sm" c="dimmed">
            {formatDuration(trip.durationMinutes)} · Ngày {formatDate(trip.departureTime)}
          </Text>
          <Group gap="sm" wrap="nowrap">
            <Text fz={18} fw={700}>
              {formatTime(trip.arrivalTime)}
            </Text>
            <Text>{trip.destination.name}</Text>
          </Group>
        </Stack>
        <Divider color="#e3d3d5" />
        <Stack gap={6}>
          <Text fw={600} size="sm">
            Hạng ghế và giá
          </Text>
          {trip.seatClasses.map((seatClass) => (
            <Group key={seatClass.seatClassId} justify="space-between" wrap="nowrap">
              <Text size="sm">{seatClass.name}</Text>
              <Text size="sm" fw={600}>
                {formatVnd(seatClass.price)}
              </Text>
            </Group>
          ))}
        </Stack>
        {amenities.length > 0 && (
          <Text size="sm" c="dimmed">
            Tiện ích: {amenities.join(', ')}
          </Text>
        )}
        <Text size="sm" c="dimmed" className={classes.tip}>
          Mỗi đơn tối đa 5 ghế. Ghế được giữ 10 phút sau khi bạn bấm Tiếp tục.
        </Text>
      </Stack>
    </section>
  )
}
