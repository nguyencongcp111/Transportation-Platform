import classes from './CustomerSeatMap.module.css'
import { SeatIcon, type SeatState } from './SeatIcon'

const LABELS: Record<SeatState, string> = {
  free: 'Trống',
  picked: 'Đang chọn',
  held: 'Người khác giữ',
  sold: 'Đã bán',
  closed: 'Ngừng bán',
}

/** Once the trip stops selling there are no free seats left to explain, only closed ones. */
export function SeatLegend({ closed }: { closed: boolean }) {
  const states: SeatState[] = [closed ? 'closed' : 'free', 'picked', 'held', 'sold']
  return (
    <ul className={classes.legend} aria-label="Chú thích">
      {states.map((state) => (
        <li key={state}>
          <span className={classes.swatch} data-state={state} aria-hidden>
            {state === 'closed' ? 'A1' : <SeatIcon state={state} />}
          </span>
          {LABELS[state]}
        </li>
      ))}
    </ul>
  )
}
