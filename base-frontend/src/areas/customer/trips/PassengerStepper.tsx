import { IconMinus, IconPlus } from '@tabler/icons-react'
import { useId } from 'react'
import classes from './SearchForm.module.css'
import { MAX_PASSENGERS } from './searchParams'

/** 1 to 5 passengers with a minus and a plus button. */
export function PassengerStepper({
  value,
  onChange,
}: {
  value: number
  onChange: (value: number) => void
}) {
  const id = useId()
  const step = (label: string, Icon: typeof IconPlus, next: number) => {
    const allowed = next >= 1 && next <= MAX_PASSENGERS
    return (
      <button
        type="button"
        className={classes.step}
        aria-label={label}
        // Not `disabled`: at the limit that would throw the keyboard focus back to the page.
        aria-disabled={!allowed}
        onClick={() => allowed && onChange(next)}
      >
        <Icon size={18} stroke={1.8} aria-hidden />
      </button>
    )
  }

  return (
    <div>
      <span id={id} className={classes.label}>
        Số khách
      </span>
      <div role="group" aria-labelledby={id} className={classes.stepper}>
        {step('Bớt khách', IconMinus, value - 1)}
        <output className={classes.count}>{value}</output>
        {step('Thêm khách', IconPlus, value + 1)}
      </div>
    </div>
  )
}
