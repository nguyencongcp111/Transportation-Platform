import { useCallback, useSyncExternalStore } from 'react'

/** Checked twice a second, so a shown second is never skipped; the page only renders when it changes. */
const TICK_MS = 500

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, TICK_MS)
  return () => clearInterval(timer)
}
const idle = () => () => {}

/**
 * Whole seconds until `deadline` (on the performance.now() clock), or null without one. 0 is shown for the
 * last second; a negative number means the time is over.
 */
export function useCountdown(deadline: number | null): number | null {
  const secondsLeft = useCallback(
    () => (deadline === null ? null : Math.ceil((deadline - performance.now()) / 1_000)),
    [deadline],
  )
  return useSyncExternalStore(deadline === null ? idle : subscribe, secondsLeft)
}
