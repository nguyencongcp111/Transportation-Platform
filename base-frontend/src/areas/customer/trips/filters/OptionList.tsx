import { IconCheck } from '@tabler/icons-react'
import classes from './OptionList.module.css'

/**
 * One choice out of a few. Buttons rather than radios: arrow keys would choose, and search, at every step.
 */
export function OptionList<K extends string>({
  label,
  options,
  value,
  onSelect,
  chips = false,
}: {
  label: string
  options: { value: K | null; label: string; short?: string }[]
  value: K | null
  onSelect: (value: K | null) => void
  /** Side by side with the short text, for the phone sheet. */
  chips?: boolean
}) {
  return (
    <div role="group" aria-label={label} className={chips ? classes.chips : classes.list}>
      {options.map((option) => (
        <button
          key={option.value ?? ''}
          type="button"
          className={chips ? classes.chip : classes.option}
          aria-pressed={option.value === value}
          aria-label={option.label}
          onClick={() => onSelect(option.value)}
        >
          {chips ? (option.short ?? option.label) : option.label}
          {!chips && <IconCheck className={classes.check} size={18} stroke={2} aria-hidden />}
        </button>
      ))}
    </div>
  )
}
