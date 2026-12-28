/**
 * Seat width and the gaps between seats, in pixels. Up to 5 columns fit a 360 px phone and up to 6 fit the
 * map beside the ticket; wider vehicles scroll inside their deck.
 */
export function seatSize(
  columns: number,
  phone: boolean,
): { width: number; column: number; row: number } {
  if (phone) {
    if (columns <= 3) return { width: 100, column: 12, row: 8 }
    if (columns === 4) return { width: 72, column: 12, row: 8 }
    if (columns === 5) return { width: 60, column: 7, row: 8 }
    return { width: 64, column: 8, row: 8 }
  }
  if (columns <= 5) return { width: 112, column: 28, row: 10 }
  return { width: 92, column: 12, row: 10 }
}
