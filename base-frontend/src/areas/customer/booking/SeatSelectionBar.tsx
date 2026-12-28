import { Box, Button, Group, Stack, Text } from '@mantine/core'
import { IconClock } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { formatCountdown } from './holds'
import classes from './SeatSelectionBar.module.css'
import { selectionTotal } from './seatSelection'
import type { TripSeatView } from './types'

/** From here on the clock turns red (G3). */
const URGENT_SECONDS = 60

type Props = {
  seats: TripSeatView[]
  selected: readonly string[]
  /** Seconds left of the customer's hold; null while nothing is held. */
  secondsLeft: number | null
  next: { label: string; disabled: boolean; loading: boolean; onClick: () => void }
  /** The "Bỏ ghế" button while seats are held. */
  release?: ReactNode
}

/** Fixed to the bottom of the window (U3): picked seats in picking order, the hold, the total, the next step. */
export function SeatSelectionBar({ seats, selected, secondsLeft, next, release }: Props) {
  const codeOf = new Map(seats.map((s) => [s.tripSeatId, s.seatCode]))
  const codes = selected.map((id) => codeOf.get(id)).filter(Boolean)
  return (
    <section
      aria-label="Ghế đã chọn và tổng tiền"
      className={classes.bar}
      data-holding={secondsLeft !== null || undefined}
    >
      <Stack gap={2} className={classes.picked}>
        <Text size="sm" c="dimmed" className={classes.codes}>
          <Box component="span" visibleFrom="sm">
            Ghế đã chọn
          </Box>
          <Box component="span" hiddenFrom="sm">
            Đã chọn
          </Box>
          {codes.length > 0 && ` (${codes.length})`}
        </Text>
        <Text fz={18} fw={700} c={codes.length ? undefined : 'dimmed'} className={classes.codes}>
          {codes.length ? codes.join(', ') : 'Chưa chọn ghế'}
        </Text>
      </Stack>
      {secondsLeft !== null && (
        <div
          role="timer"
          className={classes.clock}
          data-urgent={secondsLeft < URGENT_SECONDS || undefined}
        >
          <IconClock size={18} stroke={1.8} aria-hidden />
          <span className={classes.clockText}>Đang giữ chỗ · còn </span>
          <strong>{formatCountdown(secondsLeft)}</strong>
        </div>
      )}
      <Group gap={{ base: 8, sm: 'md' }} wrap="nowrap" className={classes.side}>
        <Stack gap={0} align="flex-end" className={classes.total}>
          <Text size="sm" c="dimmed">
            Tổng tiền
          </Text>
          <Text fz={{ base: 18, sm: 22 }} fw={700} c="brand">
            {formatVnd(selectionTotal(seats, selected))}
          </Text>
        </Stack>
        {release}
        <Button
          size="md"
          px={{ base: 10, sm: 'lg' }}
          fz={{ base: 14, sm: 'md' }}
          disabled={next.disabled}
          loading={next.loading}
          onClick={next.onClick}
        >
          {next.label}
        </Button>
      </Group>
    </section>
  )
}
