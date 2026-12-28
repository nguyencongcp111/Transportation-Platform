import { Button, Loader, Text } from '@mantine/core'
import { useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { getErrorMessage } from '@/shared/api/ApiError'
import { EmptyState, ErrorFallback, PageHeader, Panel } from '@/shared/ui'
import { useTripSearch } from '@/areas/customer/trips/api'
import { MAX_COMPARE } from '@/areas/customer/trips/compareTrips'
import { rememberSearch } from '@/areas/customer/trips/lastSearch'
import { TripCard } from '@/areas/customer/trips/TripCard'
import { TripComparison } from '@/areas/customer/trips/TripComparison'
import {
  DEFAULT_FILTERS,
  readFilters,
  writeFilters,
  type TripFilterValues,
} from '@/areas/customer/trips/tripFilters'
import { DepartureDatePicker } from '@/areas/customer/trips/DepartureDatePicker'
import { withDepartureDate } from '@/areas/customer/trips/searchParams'
import { TripFilterPanel } from '@/areas/customer/trips/TripFilterPanel'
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
  const title = `${params.get('originName') ?? 'Điểm đi'} → ${params.get('destinationName') ?? 'Điểm đến'}`
  const filters = readFilters(params)
  const query = useTripSearch(search, filters)
  const [compared, setCompared] = useComparedTrips(searchKey)
  const trips = query.data?.pages.flatMap((p) => p.content) ?? []
  const first = query.data?.pages[0]
  const [year, month, day] = search.date.split('-')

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
    <div className={classes.block}>
      <PageHeader
        title={title}
        description={`Ngày ${day}/${month}/${year} · ${search.passengers} khách`}
        mb={0}
      />
      <div className={classes.columns}>
        <div className={classes.side}>
          <TripFilterPanel
            values={filters}
            facets={first?.facets}
            onChange={changeFilters}
            onClear={clearFilters}
          />
          {/* Another day is another search: a new history entry, so Back returns to this one. */}
          <DepartureDatePicker
            value={search.date}
            onChange={(date) =>
              setParams(withDepartureDate(params, date), { state: { focus: DATE_BUTTON } })
            }
            autoFocus={(location.state as { focus?: string } | null)?.focus === DATE_BUTTON}
          />
        </div>
        <div className={classes.results}>
          {/* The empty answer to the previous filters says nothing about the new ones. */}
          {query.isPending || (query.isPlaceholderData && trips.length === 0) ? (
            <Panel center>
              <Loader aria-label="Đang tìm chuyến" />
            </Panel>
          ) : query.isError ? (
            <Panel center>
              <ErrorFallback
                message={getErrorMessage(query.error)}
                onRetry={() => void query.refetch()}
              />
            </Panel>
          ) : trips.length === 0 && query.data.pages[0].facets.totalTrips ? (
            <Panel center>
              <EmptyState
                title="Không có chuyến khớp bộ lọc"
                description={`Ngày này có ${query.data.pages[0].facets.totalTrips} chuyến khác.`}
                action={
                  <Button variant="light" onClick={clearFilters}>
                    Xoá bộ lọc
                  </Button>
                }
              />
            </Panel>
          ) : trips.length === 0 ? (
            <Panel center>
              <EmptyState
                title="Không có chuyến phù hợp"
                description="Thử chọn ngày khác hoặc điểm đi, điểm đến khác."
                action={
                  <Button component={Link} to={`/?${params}`} variant="light">
                    Đổi điều kiện tìm
                  </Button>
                }
              />
            </Panel>
          ) : (
            <>
              <Text size="sm" c="dimmed" aria-live="polite">
                {query.data.pages[0].totalElements} chuyến
              </Text>
              <section
                // Other filters start again at the top.
                key={writeFilters(new URLSearchParams(), filters).toString()}
                className={classes.list}
                aria-label="Danh sách chuyến"
                aria-busy={query.isPlaceholderData}
                tabIndex={0}
              >
                {trips.map((trip) => (
                  <TripCard
                    key={trip.tripId}
                    trip={trip}
                    compared={compared.some((t) => t.tripId === trip.tripId)}
                    compareFull={compared.length >= MAX_COMPARE}
                    onCompareChange={(on) =>
                      on
                        ? setCompared((current) => [...current, trip])
                        : removeCompared(trip.tripId)
                    }
                  />
                ))}
                {query.hasNextPage && !query.isPlaceholderData && (
                  <Button
                    variant="default"
                    flex="none"
                    loading={query.isFetchingNextPage}
                    onClick={() => void query.fetchNextPage()}
                  >
                    Xem thêm
                  </Button>
                )}
              </section>
            </>
          )}
          <TripComparison
            // The current results are newer than the moment a trip was chosen.
            trips={compared.map((c) => trips.find((t) => t.tripId === c.tripId) ?? c)}
            onRemove={removeCompared}
            onClear={() => setCompared([])}
          />
        </div>
      </div>
    </div>
  )
}
