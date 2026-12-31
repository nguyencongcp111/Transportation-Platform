import { useState, type ReactNode } from 'react'
import { todayInVietnam } from '@/shared/lib/format'
import { MonthCalendar, RollingPopup, type RollingTriggerProps } from '@/shared/ui'

/** A button that opens the month calendar; days before today cannot be chosen. */
export function DatePopup({
  value,
  onChange,
  align = 'start',
  className,
  trigger,
}: {
  value: string
  /** Not called when the customer picks the day that is already chosen. */
  onChange: (date: string) => void
  align?: 'start' | 'end'
  className?: string
  trigger: (props: RollingTriggerProps) => ReactNode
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
      align={align}
      className={className}
      trigger={trigger}
    >
      <MonthCalendar key={opening} value={value} min={todayInVietnam()} onChange={choose} />
    </RollingPopup>
  )
}
