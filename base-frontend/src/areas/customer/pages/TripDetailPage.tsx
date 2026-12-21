import {
  Badge,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Stack,
  Table,
  Text,
  Timeline,
  Title,
} from '@mantine/core'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import { formatDate, formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { useTripDetail } from '@/areas/customer/trips/api'
import type { StopPoint } from '@/areas/customer/trips/types'

export function TripDetailPage() {
  const { tripId = '' } = useParams()
  const [params] = useSearchParams()
  const query = useTripDetail(tripId, params.get('origin') ?? '', params.get('destination') ?? '')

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
    <Stack>
      <div>
        <Title order={1} size="h2">
          {trip.providerName}
        </Title>
        <Text c="dimmed">{trip.vehicleTypeName}</Text>
        <Text c="dimmed" size="sm">
          {trip.routeName}
        </Text>
      </div>

      <Card>
        <Stack gap="xs">
          <Text size="sm" c="dimmed">
            {formatDate(trip.departureTime)}
          </Text>
          <Group gap="xs">
            <Text size="xl" fw={700}>
              {formatTime(trip.departureTime)} {trip.origin.name}
            </Text>
          </Group>
          <Text size="sm" c="dimmed">
            {formatDuration(trip.durationMinutes)}
          </Text>
          <Text size="xl" fw={700}>
            {formatTime(trip.arrivalTime)} {trip.destination.name}
          </Text>
          {trip.availabilityKnown ? (
            <Badge variant="light">Còn {trip.availableSeats ?? 0} ghế</Badge>
          ) : (
            <Badge variant="light" color="gray">
              Chưa rõ số ghế trống
            </Badge>
          )}
        </Stack>
      </Card>

      <Card>
        <Title order={2} size="h4" mb="sm">
          Hạng ghế và giá vé
        </Title>
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Hạng ghế</Table.Th>
              <Table.Th>Tiện ích</Table.Th>
              <Table.Th ta="right">Giá</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {trip.seatClasses.map((seatClass) => (
              <Table.Tr key={seatClass.seatClassId}>
                <Table.Td>{seatClass.name}</Table.Td>
                <Table.Td>{seatClass.amenities ?? '—'}</Table.Td>
                <Table.Td ta="right">{formatVnd(seatClass.price)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Card>

      <Card>
        <Title order={2} size="h4" mb="sm">
          Điểm đón
        </Title>
        <StopTimeline points={trip.pickupPoints} />
      </Card>
      <Card>
        <Title order={2} size="h4" mb="sm">
          Điểm trả
        </Title>
        <StopTimeline points={trip.dropoffPoints} />
      </Card>

      <Button size="md" disabled>
        Chọn ghế (sắp có)
      </Button>
    </Stack>
  )
}

function StopTimeline({ points }: { points: StopPoint[] }) {
  return (
    <Timeline bulletSize={14} lineWidth={2}>
      {points.map((point) => (
        <Timeline.Item key={point.stopId} title={point.name}>
          <Text size="sm" c="dimmed">
            {formatTime(point.time)}
          </Text>
        </Timeline.Item>
      ))}
    </Timeline>
  )
}
