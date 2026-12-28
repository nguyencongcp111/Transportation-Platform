import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import type { SeatHold, SeatHoldResponse, TripSeatMap } from './types'

// Rules around the customer's own hold. Pure functions; none changes its arguments.

/** The server rounds seconds down, so its answers for one hold differ by up to a second plus the network. */
const JITTER_MS = 2_000

/**
 * Puts a server answer about the current hold on the page's clock (`now` = performance.now()).
 *
 * The deadline of a known hold only moves when it is off by more than rounding, e.g. after the device slept.
 * When the server has no hold any more and the last one is past its time, that hold is returned as just
 * expired, so the page can say so; one that ended early (released in another tab) is simply gone.
 */
export function receiveHold(
  answer: SeatHoldResponse | null,
  previous: SeatHold | null,
  now: number,
  wallClock: number,
): SeatHold | null {
  if (!answer) {
    const ranOut = previous && wallClock >= Date.parse(previous.expiresAt)
    return ranOut ? { ...previous, deadline: Math.min(previous.deadline, now - 1_000) } : null
  }
  const deadline = now + answer.remainingSeconds * 1_000
  const same = previous?.holdId === answer.holdId
  return {
    ...answer,
    deadline:
      same && Math.abs(previous.deadline - deadline) < JITTER_MS ? previous.deadline : deadline,
  }
}

/** The map as this customer should see it: the seats they hold themselves are still theirs to pick. */
export function withMyHold(map: TripSeatMap, hold: SeatHold | null): TripSeatMap {
  if (!hold) return map
  const mine = new Set(hold.seats.map((s) => s.tripSeatId))
  return {
    ...map,
    seats: map.seats.map((s) =>
      s.status === 'HELD' && mine.has(s.tripSeatId) ? { ...s, status: 'AVAILABLE' } : s,
    ),
  }
}

export type UnavailableSeat = { tripSeatId: string; seatCode?: string | null }

/** The seats a refused hold names; empty for any other error. */
export function unavailableFrom(error: unknown): UnavailableSeat[] {
  if (!(error instanceof ApiError) || error.code !== 'SEAT_UNAVAILABLE') return []
  const seats = (error.body as { unavailableSeats?: unknown } | null | undefined)?.unavailableSeats
  return Array.isArray(seats) ? (seats as UnavailableSeat[]) : []
}

/** 605 → "10:05" */
export function formatCountdown(seconds: number): string {
  const left = Math.max(0, seconds)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(left / 60))}:${two(left % 60)}`
}

const MESSAGES: Record<string, string> = {
  TRIP_NOT_ON_SALE: 'Chuyến đã ngừng bán vé.',
  TRIP_INVENTORY_NOT_FOUND: 'Chuyến này chưa mở chọn ghế.',
  TOO_MANY_PASSENGERS: 'Số ghế vượt quá giới hạn của một đơn.',
}

/** Why holding or giving back seats failed. The server's own details are English and stay out of it. */
export function holdErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return getErrorMessage(error)
  const known = error.code && MESSAGES[error.code]
  if (known) return known
  return error.kind === 'other' || error.kind === 'validation'
    ? 'Vui lòng tải lại trang và thử lại.'
    : getErrorMessage(error)
}
