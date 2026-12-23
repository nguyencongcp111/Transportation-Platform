// Mirrors transport-service SeatCodes.
const PATTERN = /^[\p{L}\p{N}](?:[\p{L}\p{N} .-]{0,8}[\p{L}\p{N}])?$/u

export const cleanSeatName = (text: string): string =>
  text.normalize('NFC').trim().replace(/\s+/g, ' ')

/** Two seats of a layout may not share this key. */
export const seatNameKey = (name: string): string => cleanSeatName(name).toLowerCase()

export function seatNameError(name: string, otherCodes: string[]): string | null {
  if (!PATTERN.test(cleanSeatName(name)))
    return 'Tên ghế gồm 1–10 chữ, số, dấu cách, dấu chấm hoặc gạch ngang.'
  const key = seatNameKey(name)
  return otherCodes.some((code) => seatNameKey(code) === key)
    ? 'Tên ghế này đã có trong sơ đồ.'
    : null
}
