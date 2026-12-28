import type { StopSuggestion } from './types'

/** One booking takes at most this many seats. */
export const MAX_PASSENGERS = 5

export type SearchFormInitial = {
  origin?: StopSuggestion | null
  destination?: StopSuggestion | null
  date?: string
  passengers?: number
}

/** Read the previous search back from URL parameters (the home page and "Sửa" on the results). */
export function initialFromParams(params: URLSearchParams): SearchFormInitial {
  const stop = (id: string | null, name: string | null) =>
    id && name ? { stopId: id, name, ward: null, province: null } : null
  const passengers = Number(params.get('passengers'))
  return {
    origin: stop(params.get('origin'), params.get('originName')),
    destination: stop(params.get('destination'), params.get('destinationName')),
    date: params.get('date') ?? undefined,
    passengers:
      Number.isInteger(passengers) && passengers > 0
        ? Math.min(passengers, MAX_PASSENGERS)
        : undefined,
  }
}

/** The number of passengers in a link; null when missing or not 1–5, since anyone can edit the URL. */
export function passengersFrom(params: URLSearchParams): number | null {
  const given = params.get('passengers') ?? ''
  return /^\d$/.test(given) && +given >= 1 && +given <= MAX_PASSENGERS ? +given : null
}

/**
 * The same search on another day: keeps sort, vehicle type, time and price filters, drops the chosen
 * providers (another day may not have them). Does not change `params`.
 */
export function withDepartureDate(params: URLSearchParams, date: string): URLSearchParams {
  const next = new URLSearchParams(params)
  next.set('date', date)
  next.delete('provider')
  return next
}
