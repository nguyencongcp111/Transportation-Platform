import { Badge, Button, Card, Checkbox, Group, Stack, Text } from '@mantine/core'
import { Link } from 'react-router'
import { formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { amenitiesOf } from './compareTrips'
import { tripDetailUrl } from './tripLinks'
import type { TripSearchItem } from './types'

type Props = {
  trip: TripSearchItem
  compared: boolean
  /** The comparison is full; a trip already in it can still be taken out. */
  compareFull: boolean
  onCompareChange: (compared: boolean) => void
}

export function TripCard({ trip, compared, compareFull, onCompareChange }: Props) {
  const amenities = amenitiesOf(trip)

  return (
    <Card>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <div>
            <Text fw={600}>{trip.providerName}</Text>
            <Group gap="xs">
              <Text size="sm" c="dimmed">
                {trip.vehicleTypeName}
              </Text>
              {trip.vehicleCategory === 'LIMOUSINE' && (
                <Badge size="sm" color="grape" variant="light">
                  Limousine
                </Badge>
              )}
            </Group>
          </div>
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
        <Group gap="xs">
          {trip.seatClasses.map((c) => (
            <Text key={c.seatClassId} size="sm">
              {c.name}: {formatVnd(c.price)}
            </Text>
          ))}
        </Group>
        {amenities.length > 0 && <Text size="sm">Tiện ích: {amenities.join(', ')}</Text>}
        <Checkbox
          label="So sánh"
          aria-label={`So sánh ${trip.providerName} ${formatTime(trip.departureTime)}`}
          checked={compared}
          disabled={compareFull && !compared}
          onChange={(e) => onCompareChange(e.currentTarget.checked)}
        />
        <Group justify="space-between">
          <Text fw={600}>Giá từ {formatVnd(trip.priceFrom)}</Text>
          <Button component={Link} to={tripDetailUrl(trip)} variant="light">
            Xem chi tiết
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
