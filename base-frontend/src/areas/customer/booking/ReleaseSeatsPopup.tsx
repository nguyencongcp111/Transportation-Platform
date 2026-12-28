import { Button, Checkbox, Stack, Text } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { useState } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { RollingPopup } from '@/shared/ui'
import classes from './ReleaseSeatsPopup.module.css'
import type { HeldSeat } from './types'

type Props = {
  seats: HeldSeat[]
  busy: boolean
  /** Seats to give back; null gives back the whole hold. */
  onRelease: (tripSeatIds: string[] | null) => void
}

/** "Bỏ ghế" (G6): give back everything, or tick any number of the held seats. */
export function ReleaseSeatsPopup({ seats, busy, onRelease }: Props) {
  const [open, setOpen] = useState(false)
  // Every opening starts with nothing ticked.
  const [opening, setOpening] = useState(0)

  function changeOpen(next: boolean) {
    if (next) setOpening((n) => n + 1)
    setOpen(next)
  }

  function release(tripSeatIds: string[] | null) {
    setOpen(false)
    onRelease(tripSeatIds)
  }

  return (
    <RollingPopup
      open={open}
      onOpenChange={changeOpen}
      side="above"
      align="end"
      className={classes.root}
      panelClassName={classes.panel}
      trigger={(props) => (
        <button {...props} type="button" className={classes.button} disabled={busy}>
          Bỏ ghế
          <IconChevronDown className={classes.chevron} size={16} stroke={1.8} aria-hidden />
        </button>
      )}
    >
      <SeatList key={opening} seats={seats} busy={busy} onRelease={release} />
    </RollingPopup>
  )
}

function SeatList({ seats, busy, onRelease }: Props) {
  const [ticked, setTicked] = useState<string[]>([])
  // The hold may lose seats while the list is open (another tab).
  const chosen = seats.map((s) => s.tripSeatId).filter((id) => ticked.includes(id))
  return (
    <Stack gap="xs" className={classes.list}>
      <Text fw={700}>Chọn ghế để bỏ</Text>
      <Checkbox.Group value={ticked} onChange={setTicked} aria-label="Ghế đang giữ">
        <Stack gap={4}>
          {seats.map((seat) => (
            <Checkbox
              key={seat.tripSeatId}
              value={seat.tripSeatId}
              label={`${seat.seatCode} · ${formatVnd(seat.price)}`}
              classNames={{
                root: classes.seat,
                body: classes.seatBody,
                labelWrapper: classes.seatLabel,
              }}
            />
          ))}
        </Stack>
      </Checkbox.Group>
      <Button disabled={busy || !chosen.length} onClick={() => onRelease(chosen)}>
        Bỏ {chosen.length} ghế đã chọn
      </Button>
      <Button variant="default" disabled={busy} onClick={() => onRelease(null)}>
        Bỏ toàn bộ
      </Button>
    </Stack>
  )
}
