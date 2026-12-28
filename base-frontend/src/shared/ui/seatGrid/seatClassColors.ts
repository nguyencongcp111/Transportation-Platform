const PALETTE = ['brand', 'blue', 'teal', 'grape', 'orange', 'cyan', 'lime', 'indigo']

/**
 * Stable Mantine colour per seat class name (sorted by name), so a class looks the same on the provider's
 * seat layout and on the customer's seat map.
 */
export function seatClassColors(
  seats: readonly { seatClassName: string }[],
): Record<string, string> {
  const names = [...new Set(seats.map((s) => s.seatClassName))].sort()
  return Object.fromEntries(names.map((name, i) => [name, PALETTE[i % PALETTE.length]]))
}
