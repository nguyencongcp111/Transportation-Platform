import { Badge, Button, Card, Group, Stack, Text } from '@mantine/core'
import { Link } from 'react-router'
import { formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import type { TripSearchItem } from './types'

export function TripCard({ trip }: { trip: TripSearchItem }) {
  const detailUrl = `/trips/${trip.tripId}?${new URLSearchParams({
    origin: trip.origin.stopId,
    destination: trip.destination.stopId,
  })}`

  return (
    <Card>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Text fw={600}>{trip.providerName}</Text>
          {trip.availabilityKnown ? (
            <Badge variant="light">Còn {trip.availableSeats ?? 0} ghế</Badge>
          ) : (
            <Badge variant="light" color="gray">
              Chưa rõ số ghế trống
            </Badge>
          )}
        </Group>
        <Group gap="xs" wrap="nowrap">
          <Text size="xl" fw={700}>
            {formatTime(trip.departureTime)}
          </Text>
          <Text c="dimmed">→</Text>
          <Text size="xl" fw={700}>
            {formatTime(trip.arrivalTime)}
          </Text>
          <Text size="sm" c="dimmed">
            ({formatDuration(trip.durationMinutes)})
          </Text>
        </Group>
        <Text size="sm" c="dimmed">
          {trip.origin.name} → {trip.destination.name}
        </Text>
        <Group justify="space-between">
          <Text fw={600}>Giá từ {formatVnd(trip.priceFrom)}</Text>
          <Button component={Link} to={detailUrl} variant="light">
            Xem chi tiết
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
