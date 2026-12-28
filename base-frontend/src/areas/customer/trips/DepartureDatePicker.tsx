import { IconCalendar, IconChevronDown } from '@tabler/icons-react'
import { DatePopup } from './DatePopup'
import classes from './DepartureDatePicker.module.css'

/**
 * "Đổi ngày xuất phát" under the filters: a calendar in the account popup's rolling panel. It opens
 * upwards when there is no room below (wide screens, where the button ends the filter column).
 */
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
  return (
    <DatePopup
      value={value}
      onChange={onChange}
      className={classes.root}
      trigger={(props) => (
        // autoFocus only right after the customer chose a date here.
        <button {...props} type="button" className={classes.button} autoFocus={autoFocus}>
          <IconCalendar size={18} stroke={1.8} aria-hidden />
          <span className={classes.label}>Đổi ngày xuất phát</span>
          <IconChevronDown className={classes.chevron} size={16} stroke={1.8} aria-hidden />
        </button>
      )}
    />
  )
}
