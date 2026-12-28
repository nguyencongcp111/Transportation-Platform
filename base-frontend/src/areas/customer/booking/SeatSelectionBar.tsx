import { Box, Button, Group, Stack, Text } from '@mantine/core'
import { formatVnd } from '@/shared/lib/format'
import classes from './SeatSelectionBar.module.css'
import { selectionTotal } from './seatSelection'
import type { TripSeatView } from './types'

/** Fixed to the bottom of the window (U3): picked seats in picking order, the total, the next step. */
export function SeatSelectionBar({
  seats,
  selected,
}: {
  seats: TripSeatView[]
  selected: readonly string[]
}) {
  const codeOf = new Map(seats.map((s) => [s.tripSeatId, s.seatCode]))
  const codes = selected.map((id) => codeOf.get(id)).filter(Boolean)
  return (
    <section aria-label="Ghế đã chọn và tổng tiền" className={classes.bar}>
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
      <Group gap="md" wrap="nowrap" className={classes.side}>
        <Stack gap={0} align="flex-end">
          <Text size="sm" c="dimmed">
            Tổng tiền
          </Text>
          <Text fz={{ base: 18, sm: 22 }} fw={700} c="brand">
            {formatVnd(selectionTotal(seats, selected))}
          </Text>
        </Stack>
        {/* Day 7 opens this: it holds the seats and moves on to "Đón/trả". */}
        <Button size="md" px={{ base: 'sm', sm: 'lg' }} disabled>
          Tiếp tục (sắp có)
        </Button>
      </Group>
    </section>
  )
}
