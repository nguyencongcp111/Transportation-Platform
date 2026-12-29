import { Button } from '@mantine/core'
import type { ReactNode } from 'react'
import { formatVnd } from '@/shared/lib/format'
import classes from './SeatSelectionBar.module.css'
import { seatCount, selectionTotal } from './seatSelection'
import { TimeLeft } from './TimeLeft'
import type { TripSeatView } from './types'

type Props = {
  seats: Pick<TripSeatView, 'tripSeatId' | 'seatCode' | 'price'>[]
  selected: readonly string[]
  /** How many the customer searched for, when known. */
  passengers: number | null
  /** Seconds left of the customer's hold; null while nothing is held. */
  secondsLeft: number | null
  /** What the seconds count down to. */
  clockLabel?: string
  /** Without `onClick` the button submits the form around the bar. */
  next: { label: string; disabled?: boolean; loading?: boolean; onClick?: () => void }
  /** The second button: "Bỏ ghế" while seats are held, "Sửa" while reviewing. */
  secondary?: ReactNode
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
  clockLabel = 'Đang giữ ghế, còn',
  next,
  secondary,
}: Props) {
  const codeOf = new Map(seats.map((s) => [s.tripSeatId, s.seatCode]))
  const codes = selected.map((id) => codeOf.get(id)).filter(Boolean)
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
          <div className={classes.clock}>
            <TimeLeft label={clockLabel} secondsLeft={secondsLeft} compact />
          </div>
        )}
        <div className={classes.total}>
          <p className={classes.label}>Tổng tiền</p>
          <p className={classes.amount}>{formatVnd(selectionTotal(seats, selected))}</p>
        </div>
        {secondary && <div className={classes.secondary}>{secondary}</div>}
        <Button
          type={next.onClick ? 'button' : 'submit'}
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
