// Display helpers. Instants come from the API in UTC; people read them in Vietnam time.
const ZONE = 'Asia/Ho_Chi_Minh'

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const number = new Intl.NumberFormat('vi-VN')
const time = new Intl.DateTimeFormat('vi-VN', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const date = new Intl.DateTimeFormat('vi-VN', {
  timeZone: ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const isoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 1263 → "1.263" */
export function formatNumber(value: number): string {
  return number.format(value)
}

export function formatVnd(amount: number): string {
  return vnd.format(amount)
}

export function formatTime(iso: string): string {
  return time.format(new Date(iso))
}

export function formatDate(iso: string): string {
  return date.format(new Date(iso))
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} phút`
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`
}

/** Where there is no room for words: 170 → "2g50", 120 → "2g", 45 → "45p". */
export function formatShortDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}p`
  return rest === 0 ? `${hours}g` : `${hours}g${String(rest).padStart(2, '0')}`
}

/** Today's date in Vietnam as yyyy-MM-dd (the format of <input type="date"> and the search API). */
export function todayInVietnam(now: Date = new Date()): string {
  return isoDate.format(now)
}
