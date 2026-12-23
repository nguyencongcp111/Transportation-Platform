import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  NativeSelect,
  SimpleGrid,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { IconCalendarEvent, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, Navigate, Outlet, useSearchParams } from 'react-router'
import { useRoutes } from '@/areas/provider/catalog/api'
import { useTripActions, useTrips } from '@/areas/provider/trips/api'
import { isBookingUnavailable, tripErrorMessage } from '@/areas/provider/trips/tripErrors'
import { addDays, displayDate } from '@/areas/provider/trips/tripRules'
import { TRIP_STATUS, type TripSummary } from '@/areas/provider/trips/types'
import { formatDate, formatTime, formatVnd, todayInVietnam } from '@/shared/lib/format'
import { PageFrame, Panel, QueryPanel, ScrollTable } from '@/shared/ui'

const departure = (t: TripSummary) => `${t.departureTime} ${displayDate(t.departureDate)}`

/** A draft whose opening was never confirmed: once departed it can only be deleted. */
const isExpired = (t: TripSummary) => t.openingPending && Date.parse(t.departureAt) <= Date.now()

type BulkResult = { opened: number; total: number; failures: string[]; running: boolean }

/** The provider's trips; open, close and reopen sales. Filters live in the URL. */
export function TripListPage() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') || todayInVietnam()
  const to = params.get('to') || addDays(from, 30)
  const scheduleId = params.get('scheduleId') ?? ''
  const routeId = params.get('routeId') ?? ''
  const status = params.get('status') ?? ''
  const pageNumber = Math.max(0, Math.trunc(Number(params.get('page')) || 0))
  const query = useTrips({ from, to, routeId, status, scheduleId, page: pageNumber })
  const routes = useRoutes()
  const actions = useTripActions()

  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [bulk, setBulk] = useState<BulkResult | null>(null)

  const trips = query.data?.content ?? []
  const drafts = trips.filter((t) => t.status === 'DRAFT' && !isExpired(t))
  // Only drafts still on screen count, so a trip opened elsewhere never stays selected.
  const chosen = drafts.filter((t) => selected.has(t.tripId))

  function filter(changes: Record<string, string>) {
    setSelected(new Set())
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('page')
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }

  async function run(trip: TripSummary, action: () => Promise<unknown>) {
    setFailure(null)
    setBulk(null)
    setBusy(trip.tripId)
    try {
      await action()
      setDeleting(null)
    } catch (e) {
      setFailure(`${departure(trip)}: ${tripErrorMessage(e)}`)
    } finally {
      setBusy(null)
    }
  }

  /** One request per trip; stops when booking-service is down, since every other trip would fail too. */
  async function openChosen() {
    const queue = [...chosen]
    const result: BulkResult = { opened: 0, total: queue.length, failures: [], running: true }
    setFailure(null)
    setBulk({ ...result })
    for (const trip of queue) {
      try {
        await actions.openTrip(trip.tripId)
        result.opened += 1
      } catch (e) {
        result.failures = [...result.failures, `${departure(trip)}: ${tripErrorMessage(e)}`]
        if (isBookingUnavailable(e)) break
      }
      setBulk({ ...result })
    }
    setSelected(new Set())
    setBulk({ ...result, running: false })
  }

  const locked = busy !== null || bulk?.running === true

  // The page no longer exists, e.g. its last trip was deleted: go to the last one that does.
  if (query.data && trips.length === 0 && query.data.totalElements > 0) {
    const lastPage = Math.max(0, query.data.totalPages - 1)
    if (pageNumber > lastPage) {
      const next = new URLSearchParams(params)
      if (lastPage > 0) next.set('page', String(lastPage))
      else next.delete('page')
      return <Navigate to={{ search: next.toString() }} replace />
    }
  }

  const search = params.toString()
  return (
    <PageFrame
      title="Chuyến xe"
      description="Chuyến nháp chỉ hiện với khách sau khi mở bán."
      actions={
        <Button
          component={Link}
          to={{ pathname: '/provider/trips/new', search }}
          leftSection={<IconPlus size={16} />}
        >
          Thêm chuyến
        </Button>
      }
      toolbar={
        <>
          <Panel px={20} py={14}>
            <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
              <TextInput
                label="Từ ngày"
                type="date"
                value={from}
                onChange={(e) => filter({ from: e.currentTarget.value })}
              />
              <TextInput
                label="Đến ngày"
                type="date"
                value={to}
                onChange={(e) => filter({ to: e.currentTarget.value })}
              />
              <NativeSelect
                label="Tuyến"
                value={routeId}
                onChange={(e) => filter({ routeId: e.currentTarget.value })}
                data={[
                  { value: '', label: 'Mọi tuyến' },
                  ...(routes.data ?? []).map((r) => ({
                    value: r.routeId,
                    label: `Tuyến ${r.name}`,
                  })),
                ]}
              />
              <NativeSelect
                label="Trạng thái"
                value={status}
                onChange={(e) => filter({ status: e.currentTarget.value })}
                data={[
                  { value: '', label: 'Mọi trạng thái' },
                  ...Object.entries(TRIP_STATUS).map(([value, { label }]) => ({
                    value,
                    label: `Trạng thái: ${label}`,
                  })),
                ]}
              />
            </SimpleGrid>
          </Panel>
          {scheduleId && (
            <Alert color="blue">
              <Group justify="space-between">
                <Text size="sm">Đang xem các chuyến của một lịch lặp.</Text>
                <Button size="xs" variant="subtle" onClick={() => filter({ scheduleId: '' })}>
                  Xem mọi chuyến
                </Button>
              </Group>
            </Alert>
          )}
          {failure && <Alert color="red">{failure}</Alert>}
          {bulk && (
            <Alert
              color={bulk.running ? 'blue' : bulk.failures.length ? 'yellow' : 'green'}
              aria-live="polite"
            >
              <Text size="sm">
                {`${bulk.running ? 'Đang mở bán' : 'Đã mở bán'} ${bulk.opened}/${bulk.total} chuyến.`}
              </Text>
              {bulk.failures.map((message) => (
                <Text key={message} size="sm">
                  {message}
                </Text>
              ))}
            </Alert>
          )}
          {trips.length > 0 && (
            <Group>
              <Checkbox
                label="Chọn tất cả chuyến nháp trên trang này"
                disabled={drafts.length === 0 || locked}
                checked={drafts.length > 0 && chosen.length === drafts.length}
                onChange={(e) =>
                  setSelected(new Set(e.currentTarget.checked ? drafts.map((t) => t.tripId) : []))
                }
              />
              <Button
                size="xs"
                disabled={chosen.length === 0 || busy !== null}
                loading={bulk?.running}
                onClick={() => void openChosen()}
              >
                Mở bán {chosen.length} chuyến
              </Button>
            </Group>
          )}
        </>
      }
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải chuyến"
        errorMessage={tripErrorMessage}
        empty={
          trips.length === 0 && {
            icon: IconCalendarEvent,
            title: 'Không có chuyến xe',
            description: 'Đổi bộ lọc, hoặc bấm “Thêm chuyến” để tạo chuyến mới.',
          }
        }
      >
        <ScrollTable
          // Another page or filter starts again at the top.
          key={search}
          label="Danh sách chuyến xe"
          minWidth={960}
          columns={[
            { label: 'Chọn', hidden: true, width: 48 },
            { label: 'Giờ đi → giờ đến' },
            { label: 'Tuyến' },
            { label: 'Xe' },
            { label: 'Giá từ', align: 'right' },
            { label: 'Trạng thái' },
            { label: 'Thao tác', hidden: true },
          ]}
        >
          {trips.map((t) => (
            <Table.Tr key={t.tripId}>
              <Table.Td>
                {t.status === 'DRAFT' && !isExpired(t) && (
                  <Checkbox
                    aria-label={`Chọn chuyến ${departure(t)}`}
                    disabled={locked}
                    checked={selected.has(t.tripId)}
                    onChange={(e) => {
                      const on = e.currentTarget.checked
                      setSelected((current) => {
                        const next = new Set(current)
                        if (on) next.add(t.tripId)
                        else next.delete(t.tripId)
                        return next
                      })
                    }}
                  />
                )}
              </Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>
                {departure(t)} → {formatTime(t.arrivalAt)}
                {formatDate(t.arrivalAt) !== formatDate(t.departureAt) &&
                  ` ${formatDate(t.arrivalAt)}`}
              </Table.Td>
              <Table.Td fw={600}>{t.routeName}</Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>{t.plate}</Table.Td>
              <Table.Td ta="right">{t.priceFrom === null ? '—' : formatVnd(t.priceFrom)}</Table.Td>
              <Table.Td>
                <Badge color={t.openingPending ? 'yellow' : TRIP_STATUS[t.status].color}>
                  {t.openingPending ? 'Đang chờ mở bán' : TRIP_STATUS[t.status].label}
                </Badge>
              </Table.Td>
              <Table.Td>
                <Group justify="flex-end" gap="xs" wrap="nowrap">
                  <SaleButton trip={t} disabled={locked} busy={busy === t.tripId} run={run} />
                  {t.editable && (
                    <Button
                      size="xs"
                      variant="subtle"
                      component={Link}
                      to={{ pathname: `/provider/trips/${t.tripId}`, search }}
                      aria-label={`Sửa chuyến ${departure(t)}`}
                    >
                      Sửa
                    </Button>
                  )}
                  {(t.editable || isExpired(t)) &&
                    (deleting === t.tripId ? (
                      <>
                        <Button
                          size="xs"
                          color="red"
                          disabled={locked}
                          aria-label={`Xác nhận xoá chuyến ${departure(t)}`}
                          onClick={() => void run(t, () => actions.deleteTrip(t.tripId))}
                        >
                          Xác nhận xoá
                        </Button>
                        {/* Last, where "Xoá" was: a double click must not delete. */}
                        <Button
                          size="xs"
                          variant="default"
                          disabled={locked}
                          aria-label={`Không xoá chuyến ${departure(t)}`}
                          onClick={() => setDeleting(null)}
                        >
                          Không xoá
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="xs"
                        variant="subtle"
                        disabled={locked}
                        aria-label={`Xoá chuyến ${departure(t)}`}
                        onClick={() => setDeleting(t.tripId)}
                      >
                        Xoá
                      </Button>
                    ))}
                </Group>
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
        {query.data && query.data.totalPages > 1 && (
          <Group justify="center" flex="none">
            <Button
              variant="default"
              disabled={query.data.first || locked}
              onClick={() => filter({ page: String(pageNumber - 1) })}
            >
              Trang trước
            </Button>
            <Text size="sm">
              Trang {pageNumber + 1}/{query.data.totalPages}
            </Text>
            <Button
              variant="default"
              disabled={query.data.last || locked}
              onClick={() => filter({ page: String(pageNumber + 1) })}
            >
              Trang sau
            </Button>
          </Group>
        )}
      </QueryPanel>
      <Outlet />
    </PageFrame>
  )
}

function SaleButton({
  trip,
  disabled,
  busy,
  run,
}: {
  trip: TripSummary
  disabled: boolean
  busy: boolean
  run: (trip: TripSummary, action: () => Promise<unknown>) => Promise<void>
}) {
  const { openTrip, changeSaleState } = useTripActions()
  const choices = {
    DRAFT: {
      label: trip.openingPending ? 'Thử mở bán lại' : 'Mở bán',
      action: () => openTrip(trip.tripId),
    },
    ON_SALE: { label: 'Dừng bán', action: () => changeSaleState(trip.tripId, 'SALE_CLOSED') },
    SALE_CLOSED: { label: 'Mở bán lại', action: () => changeSaleState(trip.tripId, 'OPEN') },
  }
  if (trip.status !== 'DRAFT' && trip.status !== 'ON_SALE' && trip.status !== 'SALE_CLOSED')
    return null
  if (isExpired(trip)) return null
  const { label, action } = choices[trip.status]
  return (
    <Button
      size="xs"
      variant={trip.status === 'ON_SALE' ? 'default' : 'light'}
      disabled={disabled}
      loading={busy}
      aria-label={`${label} chuyến ${departure(trip)}`}
      onClick={() => void run(trip, action)}
    >
      {label}
    </Button>
  )
}
