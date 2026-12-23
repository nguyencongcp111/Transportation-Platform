import { Badge, Button, Card, Checkbox, Group, Text } from '@mantine/core'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { amenitiesOf } from './compareTrips'
import classes from './TripCard.module.css'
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
    <Card radius={14} px={20} py={16}>
      <div className={classes.card}>
        <div className={classes.time}>
          <Group gap="xs" wrap="nowrap">
            <Text fz={20} fw={700}>
              {formatTime(trip.departureTime)}
            </Text>
            <Text c="dimmed">→</Text>
            <Text fz={20} fw={700}>
              {formatTime(trip.arrivalTime)}
            </Text>
            <Text size="sm" c="dimmed">
              ({formatDuration(trip.durationMinutes)})
            </Text>
          </Group>
          <Text size="sm" c="dimmed">
            {trip.origin.name} → {trip.destination.name}
          </Text>
        </div>
        <div className={classes.info}>
          <Group gap="xs">
            <Text fw={600}>{trip.providerName}</Text>
            {trip.vehicleCategory === 'LIMOUSINE' && <Badge color="yellow">Limousine</Badge>}
          </Group>
          <Text size="sm" c="dimmed">
            {trip.vehicleTypeName}
          </Text>
          <Group gap="xs">
            {trip.seatClasses.map((c, i) => (
              <Fragment key={c.seatClassId}>
                {i > 0 && (
                  <Text size="sm" aria-hidden>
                    ·
                  </Text>
                )}
                <Text size="sm">
                  {c.name}: {formatVnd(c.price)}
                </Text>
              </Fragment>
            ))}
          </Group>
          {amenities.length > 0 && <Text size="sm">Tiện ích: {amenities.join(', ')}</Text>}
        </div>
        <Badge className={classes.seats} color={trip.availabilityKnown ? 'green' : 'gray'}>
          {trip.availabilityKnown ? `Còn ${trip.availableSeats ?? 0} ghế` : 'Chưa rõ số ghế trống'}
        </Badge>
        <Text className={classes.price} fw={600}>
          Giá từ {formatVnd(trip.priceFrom)}
        </Text>
        <Checkbox
          className={classes.compare}
          label="So sánh"
          aria-label={`So sánh ${trip.providerName} ${formatTime(trip.departureTime)}`}
          checked={compared}
          disabled={compareFull && !compared}
          onChange={(e) => onCompareChange(e.currentTarget.checked)}
        />
        <Button
          className={classes.action}
          component={Link}
          to={tripDetailUrl(trip)}
          variant="light"
          size="xs"
        >
          Xem chi tiết
        </Button>
      </div>
    </Card>
  )
}
