import { IconCalendar, IconChevronDown } from '@tabler/icons-react'
import { usePhone } from '@/shared/lib/usePhone'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { DatePopup } from './DatePopup'
import classes from './DepartureDatePicker.module.css'

/** The day of the results; choosing another one searches again. */
export function DepartureDatePicker({
  value,
  onChange,
  autoFocus = false,
}: {
  value: string
  onChange: (date: string) => void
  /** Set on the results of a date just chosen here: the page was replaced, the focus comes back. */
  autoFocus?: boolean
}) {
  const phone = usePhone()
  const label = travelDateLabel(value)?.[phone ? 'short' : 'long'] ?? 'Chọn ngày'

  return (
    <DatePopup
      value={value}
      onChange={onChange}
      align={phone ? 'start' : 'end'}
      className={classes.root}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          className={classes.button}
          aria-label={`Đổi ngày xuất phát, ${label}`}
          // autoFocus only right after the customer chose a date here.
          autoFocus={autoFocus}
        >
          <IconCalendar className={classes.icon} size={20} stroke={1.6} aria-hidden />
          <span>{label}</span>
          <IconChevronDown className={classes.chevron} size={16} stroke={1.8} aria-hidden />
        </button>
      )}
    />
  )
}
