import { IconClock } from '@tabler/icons-react'
import { formatCountdown } from './holds'
import classes from './TimeLeft.module.css'

/** From here on the clock says it is running out (G3). */
const URGENT_SECONDS = 60

/** The clock of a hold or a payment. */
export function TimeLeft({
  label,
  secondsLeft,
  compact,
}: {
  label: string
  secondsLeft: number
  /** Where a tablet has no room for the words; they are still read out. */
  compact?: boolean
}) {
  const urgent = secondsLeft < URGENT_SECONDS
  return (
    <div
      role="timer"
      className={classes.clock}
      data-urgent={urgent || undefined}
      data-compact={compact || undefined}
    >
      <IconClock size={20} stroke={1.8} aria-hidden />
      <span className={classes.text}>{urgent ? 'Sắp hết giờ, còn' : label}</span>{' '}
      <strong>{formatCountdown(secondsLeft)}</strong>
    </div>
  )
}
