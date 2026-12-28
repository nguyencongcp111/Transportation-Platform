import { Button } from '@mantine/core'
import { useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { getErrorMessage } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { useTripSearch } from '@/areas/customer/trips/api'
import { FilterBar } from '@/areas/customer/trips/filters/FilterBar'
import { MAX_COMPARE } from '@/areas/customer/trips/compareTrips'
import { rememberSearch } from '@/areas/customer/trips/lastSearch'
import { TripCard } from '@/areas/customer/trips/TripCard'
import { TripCardSkeleton } from '@/areas/customer/trips/TripCardSkeleton'
import { TripComparison } from '@/areas/customer/trips/TripComparison'
import {
  DEFAULT_FILTERS,
  filterCount,
  readFilters,
  writeFilters,
  type TripFilterValues,
} from '@/areas/customer/trips/tripFilters'
import { RouteBar } from '@/areas/customer/trips/RouteBar'
import { passengersFrom, withDepartureDate } from '@/areas/customer/trips/searchParams'
import { useComparedTrips } from '@/areas/customer/trips/useComparedTrips'
import classes from './SearchResultsPage.module.css'

/** A new search (stops, date, passengers) starts over; changing a filter does not. */
export function SearchResultsPage() {
  const [params] = useSearchParams()
  const searchKey = ['origin', 'destination', 'date', 'passengers']
    .map((name) => params.get(name))
    .join('|')
  return <SearchResults key={searchKey} searchKey={searchKey} />
}

/** Navigation state that gives the focus back to the date button on the new results. */
const DATE_BUTTON = 'departure-date'

function SearchResults({ searchKey }: { searchKey: string }) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  useEffect(() => rememberSearch(location.search), [location.search])
  const search = {
    origin: params.get('origin') ?? '',
    destination: params.get('destination') ?? '',
    date: params.get('date') ?? '',
    passengers: Number(params.get('passengers') ?? '1'),
  }
  usePageTitle(
    `${params.get('originName') ?? 'Điểm đi'} đến ${params.get('destinationName') ?? 'Điểm đến'}`,
  )
  const passengers = passengersFrom(params)
  const filters = readFilters(params)
  const query = useTripSearch(search, filters)
  const [compared, setCompared] = useComparedTrips(searchKey)
  const trips = query.data?.pages.flatMap((p) => p.content) ?? []
  const first = query.data?.pages[0]
  // With a list on screen, a failed reload or "Xem thêm" does not take it away.
  const failed = query.isError && !query.data

  // One click can change two filters (leaving a price field and ticking a box) before the page renders again:
  // each change starts from the latest URL, not from the last rendered one.
  const latest = useRef(params)
  useEffect(() => {
    latest.current = params
  }, [params])
  function changeFilters(changes: Partial<TripFilterValues>) {
    latest.current = writeFilters(latest.current, { ...readFilters(latest.current), ...changes })
    setParams(latest.current, { replace: true })
  }
  const removeCompared = (tripId: string) =>
    setCompared((current) => current.filter((t) => t.tripId !== tripId))
  const clearFilters = () => changeFilters({ ...DEFAULT_FILTERS, sort: filters.sort })

  return (
    <div className={classes.page}>
      <RouteBar
        params={params}
        // Another day is another search: a new history entry, so Back returns to this one.
        onDateChange={(date) =>
          setParams(withDepartureDate(params, date), { state: { focus: DATE_BUTTON } })
        }
        focusDate={(location.state as { focus?: string } | null)?.focus === DATE_BUTTON}
      />
      {/* Nothing to filter when the day has no trips at all, or the search itself failed. A failure with
          filters keeps them, so that they can be undone. */}
      {(!failed || filterCount(filters) > 0) && first?.facets.totalTrips !== 0 && (
        <FilterBar
          values={filters}
          facets={first?.facets}
          total={first?.totalElements}
          loading={query.isPending || query.isPlaceholderData}
          onChange={changeFilters}
          onClear={clearFilters}
        />
      )}
      {/* The empty answer to the previous filters says nothing about the new ones. */}
      {query.isPending || (query.isPlaceholderData && trips.length === 0) ? (
        <div className={classes.list} role="status" aria-label="Đang tìm chuyến">
          <TripCardSkeleton />
          <TripCardSkeleton />
          <TripCardSkeleton />
        </div>
      ) : failed ? (
        <ErrorFallback
          title="Chưa tải được danh sách chuyến"
          titleOrder={2}
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : trips.length === 0 && query.data.pages[0].facets.totalTrips ? (
        <EmptyState
          title="Không có chuyến khớp bộ lọc"
          titleOrder={2}
          description={`Ngày này có ${query.data.pages[0].facets.totalTrips} chuyến khác.`}
          action={
            <Button variant="default" onClick={clearFilters}>
              Xoá bộ lọc
            </Button>
          }
        />
      ) : trips.length === 0 ? (
        <EmptyState
          title="Không có chuyến phù hợp"
          titleOrder={2}
          description="Thử chọn ngày khác hoặc điểm đi, điểm đến khác."
          action={
            <Button component={Link} to={`/?${params}`} variant="default">
              Đổi điều kiện tìm
            </Button>
          }
        />
      ) : (
        <section
          className={classes.list}
          aria-label="Danh sách chuyến"
          aria-busy={query.isPlaceholderData}
        >
          {trips.map((trip) => (
            <TripCard
              key={trip.tripId}
              trip={trip}
              passengers={passengers}
              compared={compared.some((t) => t.tripId === trip.tripId)}
              compareFull={compared.length >= MAX_COMPARE}
              onCompareChange={(on) =>
                on ? setCompared((current) => [...current, trip]) : removeCompared(trip.tripId)
              }
            />
          ))}
          {query.isFetchNextPageError && (
            <p role="alert" className={classes.moreFailed}>
              Chưa tải được thêm chuyến, vui lòng bấm lại.
            </p>
          )}
          {query.hasNextPage && !query.isPlaceholderData && (
            <Button
              variant="default"
              className={classes.more}
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Xem thêm
            </Button>
          )}
        </section>
      )}
      <TripComparison
        // The current results are newer than the moment a trip was chosen.
        trips={compared.map((c) => trips.find((t) => t.tripId === c.tripId) ?? c)}
        passengers={passengers}
        onRemove={removeCompared}
        onClear={() => setCompared([])}
      />
    </div>
  )
}
