import { Badge, Button, Group, Stack, Tabs, Text, useMatches } from '@mantine/core'
import type { ReactNode } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { SeatDeckGrid, seatClassColors } from '@/shared/ui'
import classes from './CustomerSeatMap.module.css'
import type { SeatStatus, TripSeatView } from './types'

/** Seat width per screen: 4 columns still fit a 360 px phone; wider layouts scroll inside their deck. */
const SEAT_WIDTH = { base: 64, sm: 92 }

const STATUS_LABEL: Record<SeatStatus, string> = {
  AVAILABLE: 'còn trống',
  HELD: 'đang có người giữ',
  SOLD: 'đã bán',
}

type Props = {
  seats: TripSeatView[]
  selected: readonly string[]
  onToggle: (seat: TripSeatView) => void
  /** The trip no longer sells: every seat is shown but none can be picked. */
  disabled: boolean
  /** Shown between the legend and the seats (one message at a time). */
  notice?: ReactNode
}

/**
 * The customer's seat map: one tab per deck, seats coloured by class. A picked seat swaps to the filled
 * colour of its class; held and sold seats are grey and cannot be picked.
 */
export function CustomerSeatMap({ seats, selected, onToggle, disabled, notice }: Props) {
  const colors = seatClassColors(seats)
  const decks = [...new Set(seats.map((s) => s.deck))].sort((a, b) => a - b)
  const picked = new Set(selected)
  const seatWidth = useMatches(SEAT_WIDTH)

  const seatButton = (seat: TripSeatView) => {
    const isPicked = picked.has(seat.tripSeatId)
    const stateClass =
      seat.status === 'SOLD'
        ? classes.sold
        : seat.status === 'HELD'
          ? classes.held
          : disabled
            ? classes.closed
            : undefined
    return (
      <Button
        className={[classes.seat, stateClass].filter(Boolean).join(' ')}
        w={seatWidth}
        h={44}
        px="xs"
        radius={9}
        color={colors[seat.seatClassName]}
        variant={isPicked ? 'filled' : 'light'}
        aria-pressed={isPicked}
        aria-label={`Ghế ${seat.seatCode}, ${seat.seatClassName}, ${formatVnd(seat.price)}, ${STATUS_LABEL[seat.status]}`}
        disabled={disabled || seat.status !== 'AVAILABLE'}
        onClick={() => onToggle(seat)}
      >
        {seat.seatCode}
      </Button>
    )
  }

  // A deck wider than the panel scrolls on its own (keyboard too), instead of pushing the page sideways.
  const grid = (onDeck: TripSeatView[]) => (
    <Stack gap={10} pt={4}>
      <Text size="xs" c="dimmed" ta="center">
        ↑ Đầu xe
      </Text>
      <div
        role="group"
        aria-label={`Sơ đồ ghế tầng ${onDeck[0]?.deck ?? 1}`}
        tabIndex={0}
        className={classes.scroll}
      >
        <SeatDeckGrid
          seats={onDeck}
          seatWidth={seatWidth}
          seatKey={(seat) => seat.tripSeatId}
          renderSeat={seatButton}
          showDeckTitle={false}
        />
      </div>
    </Stack>
  )

  const legendAndNotice = (
    <Stack gap="sm">
      <Legend seats={seats} colors={colors} />
      {notice}
    </Stack>
  )

  if (decks.length < 2) {
    return (
      <Stack gap="md">
        {legendAndNotice}
        {grid(seats)}
      </Stack>
    )
  }

  return (
    <Tabs defaultValue={String(decks[0])} classNames={{ list: classes.tabs }}>
      <Tabs.List>
        {decks.map((deck) => {
          const count = seats.filter((s) => s.deck === deck && picked.has(s.tripSeatId)).length
          const color = colors[seats.find((s) => s.deck === deck)!.seatClassName]
          return (
            <Tabs.Tab key={deck} value={String(deck)}>
              <Group gap={8} wrap="nowrap">
                <span>Tầng {deck}</span>
                {count > 0 && (
                  <Badge size="sm" variant="light" color={color} tt="none">
                    {count} đã chọn
                  </Badge>
                )}
              </Group>
            </Tabs.Tab>
          )
        })}
      </Tabs.List>
      <Stack gap="md" pt="md">
        {legendAndNotice}
        {decks.map((deck) => (
          <Tabs.Panel key={deck} value={String(deck)}>
            {grid(seats.filter((s) => s.deck === deck))}
          </Tabs.Panel>
        ))}
      </Stack>
    </Tabs>
  )
}

function Legend({ seats, colors }: { seats: TripSeatView[]; colors: Record<string, string> }) {
  const fares = Object.keys(colors).map((name) => ({
    name,
    price: seats.find((s) => s.seatClassName === name)!.price,
  }))
  return (
    <Stack gap={8}>
      <Group gap="lg">
        {fares.map(({ name, price }) => (
          <LegendItem key={name} color={colors[name]}>
            {name} · {formatVnd(price)}
          </LegendItem>
        ))}
      </Group>
      <Group gap="lg">
        <LegendItem swatch={classes.swatchPicked}>Đang chọn</LegendItem>
        <LegendItem swatch={classes.swatchHeld}>Đang có người giữ</LegendItem>
        <LegendItem swatch={classes.swatchSold}>Đã bán</LegendItem>
      </Group>
    </Stack>
  )
}

function LegendItem({
  swatch = '',
  color,
  children,
}: {
  swatch?: string
  color?: string
  children: ReactNode
}) {
  return (
    <Group gap={6} wrap="nowrap">
      <span
        className={`${classes.swatch} ${swatch}`}
        style={
          color
            ? {
                background: `var(--mantine-color-${color}-light)`,
                borderColor: `var(--mantine-color-${color}-light-hover)`,
              }
            : undefined
        }
        aria-hidden
      />
      <Text size="sm">{children}</Text>
    </Group>
  )
}
