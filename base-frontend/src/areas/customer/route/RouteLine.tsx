import { VisuallyHidden } from '@mantine/core'
import classes from './RouteLine.module.css'
import { shortStopName } from './stopName'

/** Hollow dot – line – solid dot: from here to there. A picture only; say the route in words beside it. */
export function RouteLine({ className }: { className?: string }) {
  return <span className={[classes.line, className].filter(Boolean).join(' ')} aria-hidden />
}

/** The two stops with the line between them; read out as "A đến B". */
export function RouteName({ from, to, short }: { from: string; to: string; short?: boolean }) {
  const nameOf = short ? shortStopName : (name: string) => name
  return (
    <span className={classes.name}>
      <span className={classes.stop}>{nameOf(from)}</span>
      {/* The spaces keep the words apart in the accessible name; the flex row ignores them. */}{' '}
      <VisuallyHidden>đến</VisuallyHidden> <RouteLine className={classes.between} />
      <span className={classes.stop}>{nameOf(to)}</span>
    </span>
  )
}
