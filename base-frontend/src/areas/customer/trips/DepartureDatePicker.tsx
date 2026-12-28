import { IconCalendar, IconChevronDown } from '@tabler/icons-react'
import { useState } from 'react'
import { todayInVietnam } from '@/shared/lib/format'
import { MonthCalendar, RollingPopup } from '@/shared/ui'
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
  const [open, setOpen] = useState(false)
  // A new calendar on every opening starts at the month being viewed. It stays mounted while closed, so
  // the panel can measure it before opening and fade it out after closing.
  const [opening, setOpening] = useState(0)

  function changeOpen(next: boolean) {
    if (next) setOpening((n) => n + 1)
    setOpen(next)
  }

  function choose(date: string) {
    setOpen(false)
    if (date !== value) onChange(date)
  }

  return (
    <RollingPopup
      open={open}
      onOpenChange={changeOpen}
      side="auto"
      align="start"
      className={classes.root}
      trigger={(props) => (
        // autoFocus only right after the customer chose a date here.
        <button {...props} type="button" className={classes.button} autoFocus={autoFocus}>
          <IconCalendar size={18} stroke={1.8} aria-hidden />
          <span className={classes.label}>Đổi ngày xuất phát</span>
          <IconChevronDown className={classes.chevron} size={16} stroke={1.8} aria-hidden />
        </button>
      )}
    >
      <MonthCalendar key={opening} value={value} min={todayInVietnam()} onChange={choose} />
    </RollingPopup>
  )
}
