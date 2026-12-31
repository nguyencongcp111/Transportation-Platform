import { readPendingSeatCodes } from '@/areas/customer/booking/pendingSelection'

/** Codes of the seats waiting on the trip page the customer came from; none when they came from elsewhere. */
export function pendingSeatCodes(redirectTo: string | null): string[] {
  const tripId = redirectTo?.match(/^\/trips\/([^/?#]+)/)?.[1]
  return tripId ? readPendingSeatCodes(tripId) : []
}
