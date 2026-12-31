import {
  TIME_WINDOWS,
  TRIP_SORTS,
  VEHICLE_CATEGORIES,
  type TimeWindow,
  type TripSort,
} from '@/areas/customer/trips/tripFilters'
import type { VehicleCategory } from '@/areas/customer/trips/types'

type Option<K> = { value: K | null; label: string; short?: string }

const entries = <K extends string, V>(options: Record<K, V>) => Object.entries(options) as [K, V][]

export const sortOptions: Option<TripSort>[] = entries(TRIP_SORTS).map(([value, label]) => ({
  value,
  label,
}))

export const categoryOptions: Option<VehicleCategory>[] = [
  { value: null, label: 'Mọi loại xe' },
  ...entries(VEHICLE_CATEGORIES).map(([value, label]) => ({ value, label })),
]

export const timeOptions: Option<TimeWindow>[] = [
  { value: null, label: 'Cả ngày' },
  ...entries(TIME_WINDOWS).map(([value, { label, from, to }]) => ({
    value,
    label,
    short: `${from}–${to ?? '24:00'}`,
  })),
]
