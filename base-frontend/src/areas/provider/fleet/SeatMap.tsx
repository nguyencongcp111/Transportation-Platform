import { Badge, Button, Group, Stack, Text } from '@mantine/core'
import type { Seat } from './types'

const PALETTE = ['brand', 'blue', 'teal', 'grape', 'orange', 'cyan', 'lime', 'indigo']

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
      <Group align="flex-start" gap={48}>
        {decks.map((deck) => {
          const onDeck = seats.filter((s) => s.deck === deck)
          const cols = Math.max(...onDeck.map((s) => s.colNo))
          const rows = Math.max(...onDeck.map((s) => s.rowNo))
          // Every seat is as wide as the longest name on the deck needs.
          const width = Math.max(64, Math.max(...onDeck.map((s) => s.seatCode.length)) * 9 + 22)
          const at = (row: number, col: number) =>
            onDeck.find((s) => s.rowNo === row && s.colNo === col)
          return (
            <Stack key={deck} gap="xs">
              <Text size="sm" fw={600}>
                Tầng {deck}
              </Text>
              <div
                style={{
                  display: 'grid',
                  gap: 8,
                  gridTemplateColumns: `repeat(${cols}, ${width}px)`,
                }}
              >
                {Array.from({ length: rows * cols }, (_, i) => {
                  const seat = at(Math.floor(i / cols) + 1, (i % cols) + 1)
                  if (!seat) return <span key={i} />
                  const isSelected = selected.has(seat.seatCode)
                  return (
                    <Button
                      key={seat.seatCode}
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
                })}
              </div>
            </Stack>
          )
        })}
      </Group>
    </Stack>
  )
}
