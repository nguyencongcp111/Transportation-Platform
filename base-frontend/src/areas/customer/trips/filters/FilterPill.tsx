import { IconChevronDown } from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { RollingPopup } from '@/shared/ui'
import classes from './FilterBar.module.css'

/** A pill that opens its own options. When it filters, it shows the value and reads "name: value". */
export function FilterPill({
  name,
  label = name,
  active = false,
  children,
}: {
  /** What the pill is called for screen readers. */
  name: string
  /** What it shows. */
  label?: string
  active?: boolean
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <RollingPopup
      open={open}
      onOpenChange={setOpen}
      align="auto"
      className={classes.pillRoot}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          className={classes.pill}
          data-active={active || undefined}
          aria-label={name}
        >
          <span className={classes.pillText}>{label}</span>
          <IconChevronDown className={classes.chevron} size={16} stroke={1.8} aria-hidden />
        </button>
      )}
    >
      {children(() => setOpen(false))}
    </RollingPopup>
  )
}
