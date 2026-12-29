// What the customer typed in step 2, kept per hold for this browser tab only.
import type { PassengerInput } from './passengerRules'

export type Draft = {
  /** Sent with every attempt to create this booking, so a repeated request cannot make a second one. */
  key: string
  pickupStopId: string
  dropoffStopId: string
  /** By tripSeatId. */
  passengers: Record<string, PassengerInput>
}

const keyOf = (holdId: string) => `booking-draft:${holdId}`

export function saveDraft(holdId: string, draft: Draft): void {
  try {
    sessionStorage.setItem(keyOf(holdId), JSON.stringify(draft))
  } catch {
    // Storage blocked: a reload loses what was typed.
  }
}

export function readDraft(holdId: string): Draft | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(keyOf(holdId)) ?? 'null')
    return isDraft(saved) ? saved : null
  } catch {
    return null
  }
}

export function clearDraft(holdId: string): void {
  try {
    sessionStorage.removeItem(keyOf(holdId))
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
    hasStrings(value, 'key', 'pickupStopId', 'dropoffStopId') &&
    isRecord(value.passengers) &&
    Object.values(value.passengers).every((p) => hasStrings(p, 'fullName', 'phone'))
  )
}

/** A random UUID v4. `crypto.randomUUID` is missing when the site is opened over plain http on a LAN. */
export function newIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}
