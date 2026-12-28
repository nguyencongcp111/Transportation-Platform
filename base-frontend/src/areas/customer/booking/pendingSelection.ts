// Seats a guest picked before signing in, kept per trip for this browser tab only.

const keyOf = (tripId: string) => `pending-seats:${tripId}`

export function savePendingSelection(tripId: string, tripSeatIds: readonly string[]): void {
  try {
    sessionStorage.setItem(keyOf(tripId), JSON.stringify(tripSeatIds))
  } catch {
    // Storage blocked: the customer picks again after signing in.
  }
}

export function readPendingSelection(tripId: string): string[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(keyOf(tripId)) ?? '[]')
    return Array.isArray(saved) && saved.every((id) => typeof id === 'string') ? saved : []
  } catch {
    return []
  }
}

export function clearPendingSelection(tripId: string): void {
  try {
    sessionStorage.removeItem(keyOf(tripId))
  } catch {
    // Nothing was stored either.
  }
}
