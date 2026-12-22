const DAY = 86_400_000

const toUtc = (isoDate: string) => {
  const [year, month, day] = isoDate.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

/** yyyy-MM-dd plus days, independent of the browser's time zone. */
export const addDays = (isoDate: string, days: number) =>
  new Date(toUtc(isoDate) + days * DAY).toISOString().slice(0, 10)

export const daysBetween = (start: string, end: string) =>
  Math.round((toUtc(end) - toUtc(start)) / DAY)

/** The days a weekly schedule runs, both ends included; mirrors transport-service ScheduleDates. */
export function scheduleDates(start: string, end: string, isoDays: number[]): string[] {
  if (!start || !end) return []
  const count = daysBetween(start, end)
  if (count < 0 || count > MAX_SCHEDULE_DAYS) return []
  return Array.from({ length: count + 1 }, (_, i) => addDays(start, i)).filter((date) =>
    isoDays.includes(new Date(toUtc(date)).getUTCDay() || 7),
  )
}

export const MAX_SCHEDULE_DAYS = 62
export const MIN_FARE = 1_000
export const MAX_FARE = 100_000_000

export const isValidFare = (text: string) =>
  /^\d+$/.test(text.trim()) && Number(text) >= MIN_FARE && Number(text) <= MAX_FARE

/** yyyy-MM-dd → dd/MM/yyyy */
export const displayDate = (isoDate: string) => isoDate.split('-').reverse().join('/')
