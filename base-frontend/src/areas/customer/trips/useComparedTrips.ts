import { useEffect, useState } from 'react'
import type { TripSearchItem } from './types'

const STORAGE_KEY = 'compared-trips'

function read(searchKey: string): TripSearchItem[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as {
      searchKey: string
      trips: TripSearchItem[]
    } | null
    return saved?.searchKey === searchKey ? saved.trips : []
  } catch {
    return [] // storage blocked or unreadable: start with nothing chosen
  }
}

/**
 * Trips chosen for comparison. They survive opening a trip and coming back, and are forgotten with another search.
 * Whole trips, not ids: a chosen trip may be hidden by the filters chosen afterwards.
 */
export function useComparedTrips(searchKey: string) {
  const [trips, setTrips] = useState(() => read(searchKey))
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ searchKey, trips }))
    } catch {
      // Storage blocked: the choice lasts only while the page is open.
    }
  }, [searchKey, trips])
  return [trips, setTrips] as const
}
