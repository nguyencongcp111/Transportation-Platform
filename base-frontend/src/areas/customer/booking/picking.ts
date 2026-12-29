import { reconcileSelection, toggleSeat } from './seatSelection'
import type { SeatHold, TripSeatMap, TripSeatView } from './types'

/** What the seat map tells the customer; one message at a time, the newest wins. */
export type Notice =
  | { kind: 'lost'; codes: string[] }
  | { kind: 'limit'; max: number }
  | { kind: 'expired' }
  /** Step 2 ran out of time and gave the seats back; they are still picked here. */
  | { kind: 'holdEnded' }
  | { kind: 'signedOut' }
  | { kind: 'error'; text: string }

export type Picking = { selected: string[]; notice: Notice | null }

export type PickingAction =
  | { type: 'toggle'; seat: TripSeatView; max: number }
  /** A newer map (with the customer's own seats as free) and hold; `firstSeen`: this hold is new here. */
  | { type: 'sync'; map: TripSeatMap; hold: SeatHold | null; firstSeen: boolean }
  /** A hold was refused because of these seats. */
  | { type: 'taken'; seats: { tripSeatId: string; seatCode: string }[] }
  /** The customer gave seats back; null: all of them. */
  | { type: 'released'; tripSeatIds: string[] | null }
  | { type: 'expired' }
  /** The session ended during a hold. The seats are still held, but this page cannot tell whose they are. */
  | { type: 'signedOut' }
  | { type: 'failed'; text: string }
  | { type: 'dismiss' }

const idsOf = (hold: SeatHold | null) => hold?.seats.map((s) => s.tripSeatId) ?? []

/** Every click and every answer works from the latest state, so quick taps are never lost. */
export function picking(state: Picking, action: PickingAction): Picking {
  switch (action.type) {
    case 'toggle': {
      const next = toggleSeat(state.selected, action.seat, action.max)
      return {
        selected: next.selected,
        notice:
          next.refused === 'LIMIT_REACHED' ? { kind: 'limit', max: action.max } : state.notice,
      }
    }
    case 'sync': {
      // Sales ended: nothing new can be picked, but seats already held stay the customer's.
      if (!action.map.onSale) return { ...state, selected: idsOf(action.hold) }
      // The page was opened again while holding seats.
      const selected =
        action.firstSeen && !state.selected.length ? idsOf(action.hold) : state.selected
      const next = reconcileSelection(selected, action.map)
      return {
        selected: next.selected,
        notice: next.lost.length
          ? { kind: 'lost', codes: next.lost.map((s) => s.seatCode) }
          : // A hold turned up after all (its answer was lost, or another tab made it): older bad news is wrong.
            action.firstSeen
            ? null
            : state.notice,
      }
    }
    case 'taken': {
      const taken = action.seats.map((s) => s.tripSeatId)
      return {
        selected: state.selected.filter((id) => !taken.includes(id)),
        notice: { kind: 'lost', codes: action.seats.map((s) => s.seatCode) },
      }
    }
    case 'released': {
      const { tripSeatIds } = action
      return {
        selected: tripSeatIds ? state.selected.filter((id) => !tripSeatIds.includes(id)) : [],
        notice: null,
      }
    }
    case 'expired':
      return { selected: [], notice: { kind: 'expired' } }
    case 'signedOut':
      return { selected: [], notice: { kind: 'signedOut' } }
    case 'failed':
      return { ...state, notice: { kind: 'error', text: action.text } }
    case 'dismiss':
      return { ...state, notice: null }
  }
}
