/** The server rounds seconds down, so its answers for one deadline differ by up to a second plus the network. */
const JITTER_MS = 2_000

/**
 * Puts "seconds left" on the page's clock (`now` = performance.now()). A known deadline only moves when it is
 * off by more than rounding, e.g. after the device slept.
 */
export function steadyDeadline(previous: number | null, secondsLeft: number, now: number): number {
  const deadline = now + secondsLeft * 1_000
  return previous !== null && Math.abs(previous - deadline) < JITTER_MS ? previous : deadline
}
