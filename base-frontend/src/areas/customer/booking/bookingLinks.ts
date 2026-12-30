/** The steps of booking a trip. `search` carries the stops and passengers of the search through them. */
export const seatsUrl = (tripId: string, search: string) => `/trips/${tripId}${search}`
export const detailsUrl = (tripId: string, search: string) => `/trips/${tripId}/details${search}`
export const bookingUrl = (bookingId: string) => `/bookings/${bookingId}`
export const ticketUrl = (bookingId: string) => `/bookings/${bookingId}/ticket`

export const MY_BOOKINGS = { to: '/bookings', label: 'Vé của tôi' }

/** Navigation state on the way back from step 2 when its time ran out. */
export const HOLD_ENDED = { holdEnded: true }

export const isHoldEnded = (state: unknown) =>
  (state as Partial<typeof HOLD_ENDED> | null)?.holdEnded === true
