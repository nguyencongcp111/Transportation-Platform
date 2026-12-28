import { Button } from '@mantine/core'
import { IconClock } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { formatCountdown } from './holds'
import classes from './SeatSelectionBar.module.css'
import { seatCount, selectionTotal } from './seatSelection'
import type { TripSeatView } from './types'

/** From here on the clock says it is running out (G3). */
const URGENT_SECONDS = 60

type Props = {
  seats: TripSeatView[]
  selected: readonly string[]
  /** How many the customer searched for, when known. */
  passengers: number | null
  /** Seconds left of the customer's hold; null while nothing is held. */
  secondsLeft: number | null
  next: { label: string; disabled: boolean; loading: boolean; onClick: () => void }
  /** The "Bỏ ghế" button while seats are held. */
  release?: ReactNode
}

/**
 * Fixed to the bottom of the window (U3): the hold, how many seats, the total, the next step. The ticket
 * names the seats; a phone names them here too, where the ticket is out of sight.
 */
export function SeatSelectionBar({
  seats,
  selected,
  passengers,
  secondsLeft,
  next,
  release,
}: Props) {
  const codeOf = new Map(seats.map((s) => [s.tripSeatId, s.seatCode]))
  const codes = selected.map((id) => codeOf.get(id)).filter(Boolean)
  const urgent = secondsLeft !== null && secondsLeft < URGENT_SECONDS
  return (
    <section
      aria-label="Ghế đã chọn và tổng tiền"
      className={classes.bar}
      data-holding={secondsLeft !== null || undefined}
    >
      <div className={classes.inner}>
        <div className={classes.picked}>
          <p className={classes.label}>Ghế đã chọn</p>
          <p className={classes.codes}>{codes.length ? codes.join(', ') : 'Chưa chọn ghế'}</p>
          <p className={classes.count}>{seatCount(codes.length, passengers)}</p>
        </div>
        {secondsLeft !== null && (
          <div role="timer" className={classes.clock} data-urgent={urgent || undefined}>
            <IconClock size={20} stroke={1.8} aria-hidden />
            <span className={classes.clockText}>
              {urgent ? 'Sắp hết giờ, còn' : 'Đang giữ ghế, còn'}
            </span>{' '}
            <strong>{formatCountdown(secondsLeft)}</strong>
          </div>
        )}
        <div className={classes.total}>
          <p className={classes.label}>Tổng tiền</p>
          <p className={classes.amount}>{formatVnd(selectionTotal(seats, selected))}</p>
        </div>
        {release}
        <Button
          className={classes.next}
          disabled={next.disabled}
          loading={next.loading}
          onClick={next.onClick}
        >
          {next.label}
        </Button>
      </div>
    </section>
  )
}
