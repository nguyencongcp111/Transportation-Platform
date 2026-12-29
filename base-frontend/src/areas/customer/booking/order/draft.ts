// What the customer typed in step 2, kept per customer and trip for this browser tab only.
import type { PassengerInput } from './passengerRules'

export type Draft = {
  /** The hold that `key` belongs to. */
  holdId: string
  /** Sent with every attempt to create this booking, so a repeated request cannot make a second one. */
  key: string
  /** The stops of the search the customer came from; another search starts from its own stops. */
  searched: { pickupStopId: string; dropoffStopId: string }
  pickupStopId: string
  dropoffStopId: string
  /** By tripSeatId. */
  passengers: Record<string, PassengerInput>
}

/** `id` names the customer and the trip. */
const keyOf = (id: string) => `booking-draft:${id}`

export function saveDraft(id: string, draft: Draft): void {
  try {
    sessionStorage.setItem(keyOf(id), JSON.stringify(draft))
  } catch {
    // Storage blocked: a reload loses what was typed.
  }
}

export function readDraft(id: string): Draft | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(keyOf(id)) ?? 'null')
    return isDraft(saved) ? saved : null
  } catch {
    return null
  }
}

export function clearDraft(id: string): void {
  try {
    sessionStorage.removeItem(keyOf(id))
  } catch {
    // Nothing was stored either.
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const hasStrings = (value: unknown, ...names: string[]) =>
  isRecord(value) && names.every((name) => typeof value[name] === 'string')

function isDraft(value: unknown): value is Draft {
  return (
    isRecord(value) &&
    hasStrings(value, 'holdId', 'key', 'pickupStopId', 'dropoffStopId') &&
    hasStrings(value.searched, 'pickupStopId', 'dropoffStopId') &&
    isRecord(value.passengers) &&
    Object.values(value.passengers).every((p) => hasStrings(p, 'fullName', 'phone'))
  )
}

/**
 * What step 2 opens with. A new hold gets a new key but keeps what was typed: the customer may have changed a
 * seat, or held the same ones again. Without any passenger yet, the account's owner takes the first seat.
 */
export function draftFor(
  saved: Draft | null,
  start: { holdId: string; seatIds: string[]; pickupStopId: string; dropoffStopId: string },
  account: { fullName: string; phone: string | null },
): Draft {
  const { holdId, seatIds, pickupStopId, dropoffStopId } = start
  const sameSearch =
    saved?.searched.pickupStopId === pickupStopId && saved.searched.dropoffStopId === dropoffStopId
  const stops = sameSearch
    ? { pickupStopId: saved.pickupStopId, dropoffStopId: saved.dropoffStopId }
    : { pickupStopId, dropoffStopId }
  const searched = { pickupStopId, dropoffStopId }
  if (saved?.holdId === holdId) return { ...saved, searched, ...stops }
  const passengers = saved?.passengers ?? {}
  const known = seatIds.some((id) => passengers[id])
  return {
    holdId,
    searched,
    ...stops,
    key: newIdempotencyKey(),
    passengers: known
      ? passengers
      : {
          ...passengers,
          [seatIds[0]]: { fullName: account.fullName, phone: account.phone ?? '' },
        },
  }
}

/** A random UUID v4. `crypto.randomUUID` is missing when the site is opened over plain http on a LAN. */
export function newIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}
