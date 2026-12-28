import { VisuallyHidden } from '@mantine/core'
import { usePhone } from '@/shared/lib/usePhone'
import classes from './BookingSteps.module.css'

const STEPS = ['Chọn ghế', 'Đón/trả', 'Thanh toán']

/** Where the customer is in booking a ticket. Later steps open as their days ship (day 8: Đón/trả). */
export function BookingSteps({ active }: { active: 1 | 2 | 3 }) {
  if (usePhone()) {
    return (
      <span className={classes.short}>
        Bước {active}/{STEPS.length}
        <VisuallyHidden>: {STEPS[active - 1]}</VisuallyHidden>
      </span>
    )
  }
  return (
    <ol aria-label="Các bước đặt vé" className={classes.steps}>
      {STEPS.map((label, i) => (
        <li
          key={label}
          className={classes.step}
          aria-current={i + 1 === active ? 'step' : undefined}
          data-done={i + 1 < active || undefined}
        >
          <span className={classes.dot} aria-hidden>
            {i + 1}
          </span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}
