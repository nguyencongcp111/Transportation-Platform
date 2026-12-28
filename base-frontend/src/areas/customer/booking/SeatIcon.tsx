import { IconCheck, IconClock, IconX } from '@tabler/icons-react'

export type SeatState = 'free' | 'picked' | 'held' | 'sold' | 'closed'

/** The sign of a seat's state that does not depend on its colour; a free seat has none. */
export function SeatIcon({ state }: { state: SeatState }) {
  const shared = { size: 16, 'aria-hidden': true } as const
  switch (state) {
    case 'picked':
      return <IconCheck {...shared} stroke={2.4} data-icon="check" />
    case 'held':
      return <IconClock {...shared} stroke={1.8} data-icon="clock" />
    case 'sold':
      return <IconX {...shared} stroke={2} data-icon="x" />
    default:
      return null
  }
}
