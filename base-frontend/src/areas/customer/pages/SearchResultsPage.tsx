import { Button, Center, Loader, Stack, Text } from '@mantine/core'
import { Link, useSearchParams } from 'react-router'
import { getErrorMessage } from '@/shared/api/ApiError'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'
import { useTripSearch } from '@/areas/customer/trips/api'
import { TripCard } from '@/areas/customer/trips/TripCard'

export function SearchResultsPage() {
  const [params] = useSearchParams()
  const search = {
    origin: params.get('origin') ?? '',
    destination: params.get('destination') ?? '',
    date: params.get('date') ?? '',
    passengers: Number(params.get('passengers') ?? '1'),
  }
  const title = `${params.get('originName') ?? 'Điểm đi'} → ${params.get('destinationName') ?? 'Điểm đến'}`
  const query = useTripSearch(search)
  const trips = query.data?.pages.flatMap((p) => p.content) ?? []
  const [year, month, day] = search.date.split('-')

  return (
    <>
      <PageHeader
        title={title}
        description={`Ngày ${day}/${month}/${year} · ${search.passengers} khách`}
      />
      {query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tìm chuyến" />
        </Center>
      ) : query.isError ? (
        <ErrorFallback
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : trips.length === 0 ? (
        <EmptyState
          title="Không có chuyến phù hợp"
          description="Thử chọn ngày khác hoặc điểm đi, điểm đến khác."
          action={
            <Button component={Link} to={`/?${params}`} variant="light">
              Đổi điều kiện tìm
            </Button>
          }
        />
      ) : (
        <Stack>
          <Text size="sm" c="dimmed">
            {query.data.pages[0].totalElements} chuyến
          </Text>
          {trips.map((trip) => (
            <TripCard key={trip.tripId} trip={trip} />
          ))}
          {query.hasNextPage && (
            <Button
              variant="default"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Xem thêm
            </Button>
          )}
        </Stack>
      )}
    </>
  )
}
