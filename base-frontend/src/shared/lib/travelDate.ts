const WEEKDAYS = [
  ['Chủ Nhật', 'CN'],
  ['Thứ Hai', 'T2'],
  ['Thứ Ba', 'T3'],
  ['Thứ Tư', 'T4'],
  ['Thứ Năm', 'T5'],
  ['Thứ Sáu', 'T6'],
  ['Thứ Bảy', 'T7'],
] as const

export type TravelDateLabel = { long: string; short: string; numeric: string }

/** "2026-12-30" → "Thứ Tư, 30/12/2026", "T4, 30/12", "30/12/2026"; null when it is no real date. */
export function travelDateLabel(date: string): TravelDateLabel | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const day = new Date(`${date}T00:00:00Z`)
  // "2026-02-30" rolls over to March instead of failing.
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null
  const [name, short] = WEEKDAYS[day.getUTCDay()]
  const [year, month, dayOfMonth] = date.split('-')
  const numeric = `${dayOfMonth}/${month}/${year}`
  return {
    long: `${name}, ${numeric}`,
    short: `${short}, ${dayOfMonth}/${month}`,
    numeric,
  }
}
