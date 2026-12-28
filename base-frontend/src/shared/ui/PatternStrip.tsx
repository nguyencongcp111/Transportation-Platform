import classes from './PatternStrip.module.css'

/** The triangle pattern, pale, along the bottom of quiet pages (search, not found, errors). */
export function PatternStrip() {
  return <div className={classes.strip} aria-hidden />
}
