import { Badge, Button, Group, SimpleGrid, Stack, Text } from '@mantine/core'
import type { Seat } from './types'

const PALETTE = ['blue', 'teal', 'grape', 'orange', 'pink', 'lime', 'cyan', 'red']

/** Stable colour per seat class name, for the seat buttons and the legend. */
function seatClassColors(seats: Seat[]): Record<string, string> {
  const names = [...new Set(seats.map((s) => s.seatClassName))].sort()
  return Object.fromEntries(names.map((name, i) => [name, PALETTE[i % PALETTE.length]]))
}

/**
 * Seat grid per deck (rowNo × colNo), each seat a toggle button labelled with its code and class.
 * Sprint 2 reuses it for the customer's seat map.
 */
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
  const decks = [...new Set(seats.map((s) => s.deck))].sort((a, b) => a - b)
  return (
    <Stack>
      <Group gap="xs">
        {Object.entries(colors).map(([name, color]) => (
          <Badge key={name} color={color} variant="light">
            {name}
          </Badge>
        ))}
      </Group>
      <Group align="flex-start" gap="xl">
        {decks.map((deck) => {
          const onDeck = seats.filter((s) => s.deck === deck)
          const cols = Math.max(...onDeck.map((s) => s.colNo))
          const rows = Math.max(...onDeck.map((s) => s.rowNo))
          const at = (row: number, col: number) =>
            onDeck.find((s) => s.rowNo === row && s.colNo === col)
          return (
            <Stack key={deck} gap="xs">
              <Text fw={600}>Tầng {deck}</Text>
              <SimpleGrid cols={cols} spacing={6} verticalSpacing={6}>
                {Array.from({ length: rows * cols }, (_, i) => {
                  const seat = at(Math.floor(i / cols) + 1, (i % cols) + 1)
                  if (!seat) return <span key={i} />
                  const isSelected = selected.has(seat.seatCode)
                  return (
                    <Button
                      key={seat.seatCode}
                      size="xs"
                      w={64}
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
                })}
              </SimpleGrid>
            </Stack>
          )
        })}
      </Group>
    </Stack>
  )
}
