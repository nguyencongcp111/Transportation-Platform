// Seats a guest picked before signing in, kept per trip for this browser tab only.

const keyOf = (tripId: string) => `pending-seats:${tripId}`
/** Only for telling the customer which seats are waiting; the ids above are what counts. */
const codesKeyOf = (tripId: string) => `pending-seat-codes:${tripId}`

export function savePendingSelection(
  tripId: string,
  tripSeatIds: readonly string[],
  seatCodes: readonly string[] = [],
): void {
  try {
    sessionStorage.setItem(keyOf(tripId), JSON.stringify(tripSeatIds))
    sessionStorage.setItem(codesKeyOf(tripId), JSON.stringify(seatCodes))
  } catch {
    // Storage blocked: the customer picks again after signing in.
  }
}

export const readPendingSelection = (tripId: string) => readStrings(keyOf(tripId))

export const readPendingSeatCodes = (tripId: string) => readStrings(codesKeyOf(tripId))

export function clearPendingSelection(tripId: string): void {
  try {
    sessionStorage.removeItem(keyOf(tripId))
    sessionStorage.removeItem(codesKeyOf(tripId))
  } catch {
    // Nothing was stored either.
  }
}

function readStrings(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) && saved.every((id) => typeof id === 'string') ? saved : []
  } catch {
    return []
  }
}
