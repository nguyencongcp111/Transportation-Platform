import type { VehicleCategory } from './types'

export const TRIP_SORTS = {
  DEPARTURE_ASC: 'Giờ đi sớm nhất',
  DEPARTURE_DESC: 'Giờ đi muộn nhất',
  PRICE_ASC: 'Giá thấp nhất',
  PRICE_DESC: 'Giá cao nhất',
  DURATION_ASC: 'Thời gian đi ngắn nhất',
} as const
export type TripSort = keyof typeof TRIP_SORTS

/** Departure windows [from, to) in Vietnam time; no `to` means until the end of the day. */
export const TIME_WINDOWS = {
  night: { label: 'Rạng sáng (00:00–06:00)', short: 'Rạng sáng', from: '00:00', to: '06:00' },
  morning: { label: 'Buổi sáng (06:00–12:00)', short: 'Buổi sáng', from: '06:00', to: '12:00' },
  afternoon: { label: 'Buổi chiều (12:00–18:00)', short: 'Buổi chiều', from: '12:00', to: '18:00' },
  evening: { label: 'Buổi tối (18:00–24:00)', short: 'Buổi tối', from: '18:00', to: null },
} as const
export type TimeWindow = keyof typeof TIME_WINDOWS

export const VEHICLE_CATEGORIES: Record<VehicleCategory, string> = {
  COACH: 'Xe khách',
  LIMOUSINE: 'Limousine',
}

export type TripFilterValues = {
  providers: string[]
  category: VehicleCategory | null
  time: TimeWindow | null
  priceMin: number | null
  priceMax: number | null
  sort: TripSort
}

export const DEFAULT_FILTERS: TripFilterValues = {
  providers: [],
  category: null,
  time: null,
  priceMin: null,
  priceMax: null,
  sort: 'DEPARTURE_ASC',
}

const oneOf = <K extends string>(options: Record<K, unknown>, value: string | null): K | null =>
  value !== null && Object.hasOwn(options, value) ? (value as K) : null

const price = (value: string | null) => {
  const amount = value !== null && /^\d+$/.test(value) ? Number(value) : NaN
  return Number.isSafeInteger(amount) ? amount : null
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const MAX_PROVIDERS = 50 // limit of the API

/** Filters live in the URL, which anyone can edit: unknown values are ignored. */
export function readFilters(params: URLSearchParams): TripFilterValues {
  const min = price(params.get('priceMin'))
  const max = price(params.get('priceMax'))
  const reversed = min !== null && max !== null && min > max
  return {
    providers: [...new Set(params.getAll('provider'))]
      .filter((id) => UUID.test(id))
      .slice(0, MAX_PROVIDERS),
    category: oneOf(VEHICLE_CATEGORIES, params.get('category')),
    time: oneOf(TIME_WINDOWS, params.get('time')),
    priceMin: reversed ? null : min,
    priceMax: reversed ? null : max,
    sort: oneOf(TRIP_SORTS, params.get('sort')) ?? DEFAULT_FILTERS.sort,
  }
}

/** Keeps every other parameter; default values are left out of the URL. */
export function writeFilters(params: URLSearchParams, values: TripFilterValues): URLSearchParams {
  const next = new URLSearchParams(params)
  const set = (name: string, value: string | number | null) => {
    if (value === null) next.delete(name)
    else next.set(name, String(value))
  }
  next.delete('provider')
  values.providers.forEach((id) => next.append('provider', id))
  set('category', values.category)
  set('time', values.time)
  set('priceMin', values.priceMin)
  set('priceMax', values.priceMax)
  set('sort', values.sort === DEFAULT_FILTERS.sort ? null : values.sort)
  return next
}

/** How many filters narrow the list; sorting does not. */
export const filterCount = (values: TripFilterValues) =>
  [
    values.providers.length > 0,
    values.category !== null,
    values.time !== null,
    values.priceMin !== null || values.priceMax !== null,
  ].filter(Boolean).length

/** Query parameters of GET /api/trips/search. */
export function toApiParams(values: TripFilterValues): [string, string][] {
  const window = values.time ? TIME_WINDOWS[values.time] : null
  const optional: [string, string | number | null | undefined][] = [
    ['category', values.category],
    ['departureFrom', window?.from],
    ['departureTo', window?.to],
    ['priceMin', values.priceMin],
    ['priceMax', values.priceMax],
    ['sort', values.sort],
  ]
  return [
    ...values.providers.map((id): [string, string] => ['providerId', id]),
    ...optional.flatMap(([name, value]): [string, string][] =>
      value === null || value === undefined ? [] : [[name, String(value)]],
    ),
  ]
}
