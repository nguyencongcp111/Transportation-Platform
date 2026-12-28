import { Badge, Button, Card, CloseButton, Group, Modal, Stack, Table, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { amenitiesOf, highlights } from './compareTrips'
import classes from './TripComparison.module.css'
import { tripDetailUrl } from './tripLinks'
import type { TripSearchItem } from './types'

type Props = {
  trips: TripSearchItem[]
  passengers: number | null
  onRemove: (tripId: string) => void
  onClear: () => void
}

/** Bar with the chosen trips and a dialog showing them side by side. */
export function TripComparison({ trips, passengers, onRemove, onClear }: Props) {
  const [opened, { open, close }] = useDisclosure()
  if (trips.length === 0) return null
  function remove(tripId: string) {
    if (trips.length <= 2) close() // one trip is not a comparison
    onRemove(tripId)
  }
  const { cheapest, fastest } = highlights(trips)

  const rows: { label: string; cell: (trip: TripSearchItem) => ReactNode }[] = [
    { label: 'Loại xe', cell: (t) => t.vehicleTypeName },
    {
      label: 'Giờ đi → giờ đến',
      cell: (t) => `${formatTime(t.departureTime)} → ${formatTime(t.arrivalTime)}`,
    },
    {
      label: 'Thời gian đi',
      cell: (t) => (
        <Highlighted text={formatDuration(t.durationMinutes)}>
          {fastest.includes(t.tripId) && 'Nhanh nhất'}
        </Highlighted>
      ),
    },
    {
      label: 'Giá từ',
      cell: (t) => (
        <Highlighted text={formatVnd(t.priceFrom)}>
          {cheapest.includes(t.tripId) && 'Rẻ nhất'}
        </Highlighted>
      ),
    },
    {
      label: 'Hạng ghế',
      cell: (t) =>
        t.seatClasses.map((c) => (
          <Text key={c.seatClassId} size="sm">
            {c.name}: {formatVnd(c.price)}
          </Text>
        )),
    },
    { label: 'Tiện ích', cell: (t) => amenitiesOf(t).join(', ') || '—' },
    {
      label: 'Ghế trống',
      cell: (t) => (t.availabilityKnown ? (t.availableSeats ?? 0) : 'Chưa rõ'),
    },
    {
      label: '',
      cell: (t) => (
        <Button
          component={Link}
          to={tripDetailUrl(t, passengers)}
          size="xs"
          variant="light"
          aria-label={`Đặt vé ${t.providerName} ${formatTime(t.departureTime)}`}
        >
          Đặt vé
        </Button>
      ),
    },
  ]

  return (
    <>
      <Card shadow="md" px="md" py="xs" radius={12} className={classes.bar}>
        <Group justify="space-between">
          <Text size="sm" fw={600} aria-live="polite">
            Đã chọn {trips.length} chuyến
          </Text>
          <Group gap="xs">
            <Button size="xs" variant="subtle" onClick={onClear}>
              Bỏ chọn
            </Button>
            <Button size="xs" disabled={trips.length < 2} onClick={open}>
              So sánh
            </Button>
          </Group>
        </Group>
      </Card>
      <Modal opened={opened} onClose={close} title="So sánh chuyến" size="xl">
        <Table.ScrollContainer minWidth={140 + 180 * trips.length}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nhà xe</Table.Th>
                {trips.map((t) => (
                  <Table.Th key={t.tripId}>
                    <Group gap="xs" wrap="nowrap" justify="space-between">
                      {t.providerName}
                      <CloseButton
                        size="sm"
                        aria-label={`Bỏ ${t.providerName} ${formatTime(t.departureTime)}`}
                        onClick={() => remove(t.tripId)}
                      />
                    </Group>
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map(({ label, cell }) => (
                <Table.Tr key={label}>
                  <Table.Th scope="row">{label}</Table.Th>
                  {trips.map((t) => (
                    <Table.Td key={t.tripId}>{cell(t)}</Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Modal>
    </>
  )
}

function Highlighted({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Stack gap={4} align="flex-start">
      {text}
      {children && (
        <Badge size="sm" color="green" variant="light">
          {children}
        </Badge>
      )}
    </Stack>
  )
}
