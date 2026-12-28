import { useState } from 'react'
import { formatVnd } from '@/shared/lib/format'
import classes from './CustomerSeatMap.module.css'
import { SeatIcon, type SeatState } from './SeatIcon'
import type { SeatStatus, TripSeatView } from './types'

const STATUS_LABEL: Record<SeatStatus, string> = {
  AVAILABLE: 'còn trống',
  HELD: 'đang có người giữ',
  SOLD: 'đã bán',
}

function stateOf(seat: TripSeatView, picked: boolean, closed: boolean): SeatState {
  if (seat.status === 'SOLD') return 'sold'
  if (seat.status === 'HELD') return 'held'
  if (picked) return 'picked'
  return closed ? 'closed' : 'free'
}

/** One seat. Its state shows in the fill, the edge and a sign, never in colour alone. */
export function SeatButton({
  seat,
  picked,
  closed,
  locked,
  showPrice,
  width,
  onClick,
}: {
  seat: TripSeatView
  picked: boolean
  /** The trip no longer sells. */
  closed: boolean
  /** Seats cannot change right now; they keep their look. */
  locked: boolean
  /** On a deck with several fares. */
  showPrice: boolean
  width: number
  onClick: () => void
}) {
  const state = stateOf(seat, picked, closed)
  // The sign fades in after a tap or a click only; with the keyboard the seat changes at once.
  const [tapped, setTapped] = useState(false)
  return (
    <button
      type="button"
      className={classes.seat}
      style={{ width }}
      data-state={state}
      data-tapped={tapped || undefined}
      aria-pressed={picked}
      aria-label={`Ghế ${seat.seatCode}, ${seat.seatClassName}, ${formatVnd(seat.price)}, ${STATUS_LABEL[seat.status]}`}
      disabled={seat.status !== 'AVAILABLE' || closed || locked}
      onClick={(event) => {
        setTapped(event.detail > 0)
        onClick()
      }}
      // Done: the sign must not play again when its deck comes back into view.
      onTransitionEnd={(event) => {
        if (event.target !== event.currentTarget) setTapped(false)
      }}
    >
      <span className={classes.code}>
        <SeatIcon state={state} />
        <span>{seat.seatCode}</span>
      </span>
      {showPrice && <span className={classes.seatPrice}>{formatVnd(seat.price)}</span>}
    </button>
  )
}
