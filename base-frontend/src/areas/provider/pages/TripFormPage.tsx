import {
  Alert,
  Anchor,
  Button,
  Card,
  Center,
  Checkbox,
  Group,
  Loader,
  NativeSelect,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useRoutes } from '@/areas/provider/catalog/api'
import { useSeatLayout, useVehicles } from '@/areas/provider/fleet/api'
import { useTrip, useTripActions } from '@/areas/provider/trips/api'
import { FareFields } from '@/areas/provider/trips/FareFields'
import {
  NO_FUTURE_RUN,
  SCHEDULE_TOO_LONG,
  tripErrorMessage,
} from '@/areas/provider/trips/tripErrors'
import {
  MAX_SCHEDULE_DAYS,
  START_AFTER_END,
  daysBetween,
  futureScheduleDates,
  isValidFare,
  scheduleDates,
  startsAfterEnd,
} from '@/areas/provider/trips/tripRules'
import type { Trip } from '@/areas/provider/trips/types'
import { todayInVietnam } from '@/shared/lib/format'
import { ErrorFallback, PageHeader } from '@/shared/ui'

const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** Task 18: one trip on a date, or a weekly schedule that creates a draft trip per matching day. */
export function TripFormPage() {
  const { tripId } = useParams()
  const query = useTrip(tripId)
  if (tripId && query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải chuyến" />
      </Center>
    )
  }
  // A failed background refresh must not replace the form and lose what was typed.
  if (tripId && !query.data) {
    return (
      <ErrorFallback message={tripErrorMessage(query.error)} onRetry={() => void query.refetch()} />
    )
  }
  return <TripForm key={tripId ?? 'new'} existing={tripId ? (query.data ?? null) : null} />
}

function lockedMessage(trip: Trip): string | null {
  if (trip.editable) return null
  if (trip.openingPending)
    return 'Chuyến đang chờ mở bán nên không sửa được. Hãy thử mở bán lại ở danh sách chuyến.'
  return 'Chuyến đã mở bán nên không sửa được.'
}

function TripForm({ existing }: { existing: Trip | null }) {
  const navigate = useNavigate()
  const routes = useRoutes()
  const vehicles = useVehicles()
  const { saveTrip, createSchedule } = useTripActions()
  const locked = existing ? lockedMessage(existing) : null

  const [routeId, setRouteId] = useState(existing?.routeId ?? '')
  const [vehicleId, setVehicleId] = useState(existing?.vehicleId ?? '')
  const [repeats, setRepeats] = useState(false)
  const [date, setDate] = useState(existing?.departureDate ?? '')
  const [endDate, setEndDate] = useState('')
  const [time, setTime] = useState(existing?.departureTime ?? '')
  const [days, setDays] = useState<number[]>([])
  const [prices, setPrices] = useState<Record<string, string>>(
    Object.fromEntries((existing?.fares ?? []).map((f) => [f.seatClassId, String(f.price)])),
  )
  const [checked, setChecked] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const vehicle = vehicles.data?.find((v) => v.vehicleId === vehicleId)
  const layout = useSeatLayout(vehicle?.layout.layoutId)
  const classes = [
    ...new Map(
      (layout.data?.seats ?? []).map((s) => [
        s.seatClassId,
        { seatClassId: s.seatClassId, name: s.seatClassName },
      ]),
    ).values(),
  ]
  const dates = futureScheduleDates(date, endDate, days, time)
  const reversed = repeats && startsAfterEnd(date, endDate)
  const rangeTooLong = repeats && date && endDate && daysBetween(date, endDate) > MAX_SCHEDULE_DAYS

  function problem(): string | null {
    if (!routeId || !vehicleId) return 'Chọn tuyến và xe.'
    if (!date || !time || (repeats && !endDate)) return 'Nhập đủ ngày và giờ đi.'
    if (rangeTooLong) return SCHEDULE_TOO_LONG
    if (repeats && scheduleDates(date, endDate, days).length === 0)
      return 'Không có ngày nào khớp với các thứ đã chọn.'
    if (repeats && dates.length === 0) return NO_FUTURE_RUN
    if (classes.length === 0) return 'Chưa tải được hạng ghế của xe, vui lòng thử lại.'
    return null
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    // The date field already shows this problem.
    if (reversed) {
      setFailure(null)
      return
    }
    const invalid = problem()
    setFailure(invalid)
    if (invalid || classes.some((c) => !isValidFare(prices[c.seatClassId] ?? ''))) return
    const fares = classes.map(({ seatClassId }) => ({
      seatClassId,
      price: Number(prices[seatClassId]),
    }))
    setSaving(true)
    try {
      if (repeats) {
        const schedule = await createSchedule({
          routeId,
          vehicleId,
          departureTime: time,
          startDate: date,
          endDate,
          daysOfWeek: [...days].sort(),
          fares,
        })
        const range = new URLSearchParams({
          scheduleId: schedule.scheduleId,
          from: date,
          to: endDate,
        })
        navigate(`/provider/trips?${range}`)
      } else {
        await saveTrip(existing?.tripId ?? null, {
          routeId,
          vehicleId,
          departureDate: date,
          departureTime: time,
          fares,
        })
        navigate(`/provider/trips?${new URLSearchParams({ from: date })}`)
      }
    } catch (e) {
      setFailure(tripErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  // An inactive route or vehicle is offered only when the edited trip already uses it.
  const routeOptions = (routes.data ?? []).filter(
    (r) => r.status === 'ACTIVE' || r.routeId === existing?.routeId,
  )
  const vehicleOptions = (vehicles.data ?? []).filter(
    (v) => v.status === 'ACTIVE' || v.vehicleId === existing?.vehicleId,
  )

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        <PageHeader
          title={existing ? `Chuyến ${existing.routeName}` : 'Thêm chuyến'}
          description="Chuyến được lưu ở dạng nháp; mở bán ở danh sách chuyến."
        />
        {locked && <Alert color="yellow">{locked}</Alert>}
        {failure && <Alert color="red">{failure}</Alert>}
        {(routes.isError || vehicles.isError) && (
          <Alert color="red">
            <Group justify="space-between">
              <Text size="sm">Không tải được danh sách tuyến và xe.</Text>
              <Button
                size="xs"
                variant="light"
                onClick={() => {
                  void routes.refetch()
                  void vehicles.refetch()
                }}
              >
                Thử lại
              </Button>
            </Group>
          </Alert>
        )}
        {routes.data && routeOptions.length === 0 && (
          <Text size="sm">
            Chưa có tuyến nào đang dùng.{' '}
            <Anchor component={Link} to="/provider/routes/new">
              Tạo tuyến
            </Anchor>
          </Text>
        )}
        {vehicles.data && vehicleOptions.length === 0 && (
          <Text size="sm">
            Chưa có xe nào đang dùng.{' '}
            <Anchor component={Link} to="/provider/vehicles">
              Thêm xe
            </Anchor>
          </Text>
        )}
        <Card withBorder>
          <Stack>
            <Group grow align="flex-start">
              <NativeSelect
                label="Tuyến"
                disabled={!!locked}
                value={routeId}
                onChange={(e) => setRouteId(e.currentTarget.value)}
                data={[
                  { value: '', label: 'Chọn tuyến' },
                  ...routeOptions.map((r) => ({ value: r.routeId, label: r.name })),
                ]}
              />
              <NativeSelect
                label="Xe"
                disabled={!!locked}
                value={vehicleId}
                onChange={(e) => setVehicleId(e.currentTarget.value)}
                data={[
                  { value: '', label: 'Chọn xe' },
                  ...vehicleOptions.map((v) => ({
                    value: v.vehicleId,
                    label: `${v.plate} · ${v.vehicleType.name} (${v.layout.seatCount} chỗ)`,
                  })),
                ]}
              />
            </Group>
            {!existing && (
              <SegmentedControl
                value={repeats ? 'repeat' : 'once'}
                onChange={(value) => setRepeats(value === 'repeat')}
                data={[
                  { value: 'once', label: 'Một ngày' },
                  { value: 'repeat', label: 'Lặp theo lịch' },
                ]}
              />
            )}
            <Group grow align="flex-start">
              <TextInput
                label={repeats ? 'Từ ngày' : 'Ngày đi'}
                type="date"
                min={todayInVietnam()}
                disabled={!!locked}
                value={date}
                error={reversed ? START_AFTER_END : undefined}
                onChange={(e) => setDate(e.currentTarget.value)}
              />
              {repeats && (
                <TextInput
                  label="Đến ngày"
                  type="date"
                  min={date || todayInVietnam()}
                  value={endDate}
                  onChange={(e) => setEndDate(e.currentTarget.value)}
                />
              )}
              <TextInput
                label="Giờ đi"
                type="time"
                disabled={!!locked}
                value={time}
                onChange={(e) => setTime(e.currentTarget.value)}
              />
            </Group>
            {repeats && (
              <>
                <Group>
                  {DAYS.map((label, i) => (
                    <Checkbox
                      key={label}
                      label={label}
                      checked={days.includes(i + 1)}
                      onChange={(e) => {
                        const on = e.currentTarget.checked
                        setDays((d) => (on ? [...d, i + 1] : d.filter((x) => x !== i + 1)))
                      }}
                    />
                  ))}
                </Group>
                {!reversed && (
                  <Text size="sm" c={rangeTooLong ? 'red' : 'dimmed'}>
                    {rangeTooLong ? SCHEDULE_TOO_LONG : `Sẽ tạo ${dates.length} chuyến nháp.`}
                  </Text>
                )}
              </>
            )}
          </Stack>
        </Card>
        {vehicle && (
          <Card withBorder>
            {layout.isError ? (
              <ErrorFallback
                message={tripErrorMessage(layout.error)}
                onRetry={() => void layout.refetch()}
              />
            ) : (
              <FareFields
                classes={classes}
                values={prices}
                showErrors={checked}
                disabled={!!locked}
                onChange={(id, value) => setPrices((p) => ({ ...p, [id]: value }))}
              />
            )}
          </Card>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={() => navigate('/provider/trips')}>
            {locked ? 'Quay lại' : 'Huỷ'}
          </Button>
          {!locked && (
            <Button type="submit" loading={saving}>
              {repeats ? 'Tạo lịch' : 'Lưu chuyến'}
            </Button>
          )}
        </Group>
      </Stack>
    </form>
  )
}
