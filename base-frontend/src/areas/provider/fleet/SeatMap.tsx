import { Badge, Button, Group, Stack } from '@mantine/core'
import { SeatDeckGrid, seatClassColors } from '@/shared/ui'
import type { Seat } from './types'

/** Seat grid per deck, each seat a toggle button labelled with its code and class. */
export function SeatMap({
  seats,
  selected,
  onToggle,
  disabled = false,
}: {
  seats: Seat[]
  selected: ReadonlySet<string>
  onToggle: (seatCode: string) => void
  disabled?: boolean
}) {
  const colors = seatClassColors(seats)
  // One seat width for every deck, as wide as the longest name needs, so the decks match.
  const seatWidth = Math.max(64, Math.max(...seats.map((s) => s.seatCode.length)) * 9 + 22)
  return (
    <Stack>
      <Group gap="xs">
        {Object.entries(colors).map(([name, color]) => (
          <Badge key={name} color={color} variant="light">
            {name}
          </Badge>
        ))}
      </Group>
      <SeatDeckGrid
        seats={seats}
        seatWidth={seatWidth}
        seatKey={(seat) => seat.seatCode}
        renderSeat={(seat) => {
          const isSelected = selected.has(seat.seatCode)
          return (
            <Button
              h={40}
              px="xs"
              fz={13}
              color={colors[seat.seatClassName]}
              variant={isSelected ? 'filled' : 'light'}
              aria-pressed={isSelected}
              aria-label={`Ghế ${seat.seatCode}, ${seat.seatClassName}`}
              disabled={disabled}
              onClick={() => onToggle(seat.seatCode)}
            >
              {seat.seatCode}
            </Button>
          )
        }}
      />
    </Stack>
  )
}
