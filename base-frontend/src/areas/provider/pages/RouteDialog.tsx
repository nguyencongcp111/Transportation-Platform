import {
  ActionIcon,
  Alert,
  Button,
  Center,
  Checkbox,
  Group,
  Loader,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { IconArrowDown, IconArrowUp, IconTrash } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useRoute, useSaveRoute } from '@/areas/provider/catalog/api'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { routeStopErrors } from '@/areas/provider/catalog/routeRules'
import { StopPicker } from '@/areas/provider/catalog/StopPicker'
import type { Route, Stop } from '@/areas/provider/catalog/types'
import { placeOf } from '@/shared/lib/address'
import { ErrorFallback, FormDialog } from '@/shared/ui'
import classes from './RouteDialog.module.css'

type Row = {
  stopId: string
  name: string
  place: string
  minutes: string
  pickup: boolean
  dropoff: boolean
}

/** Creates or edits a route on top of the list; stops are kept in travel order (plan C4). */
export function RouteDialog() {
  const { routeId } = useParams()
  const navigate = useNavigate()
  const query = useRoute(routeId)
  const close = () => void navigate('/provider/routes')

  return (
    <FormDialog title={routeId ? 'Sửa tuyến' : 'Thêm tuyến'} size={780} onClose={close}>
      {routeId && query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tải tuyến" />
        </Center>
      ) : routeId && !query.data ? (
        <ErrorFallback
          message={catalogErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <RouteForm key={routeId ?? 'new'} existing={query.data ?? null} onClose={close} />
      )}
    </FormDialog>
  )
}

function rowsOf(route: Route | null): Row[] {
  return (route?.stops ?? []).map((s) => ({
    stopId: s.stopId,
    name: s.name,
    place: placeOf(s),
    minutes: String(s.offsetMin),
    pickup: s.pickup,
    dropoff: s.dropoff,
  }))
}

function RouteForm({ existing, onClose }: { existing: Route | null; onClose: () => void }) {
  const save = useSaveRoute()
  const locked = existing?.inUse ?? false
  const [name, setName] = useState(existing?.name ?? '')
  const [rows, setRows] = useState<Row[]>(rowsOf(existing))
  const [errors, setErrors] = useState<{
    name?: string
    list?: string
    byIndex: Record<number, string>
  }>({
    byIndex: {},
  })
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function add(stop: Stop) {
    setRows((current) => {
      const previous = current.at(-1)
      const minutes = previous ? String((Number(previous.minutes) || 0) + 30) : '0'
      return [
        ...current,
        {
          stopId: stop.stopId,
          name: stop.name,
          place: placeOf(stop),
          minutes,
          pickup: true,
          dropoff: current.length > 0,
        },
      ]
    })
  }

  function move(index: number, delta: -1 | 1) {
    setRows((current) => {
      const next = [...current]
      const target = index + delta
      if (target < 0 || target >= next.length) return current
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function update(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    const stops = rows.map((r) => ({
      stopId: r.stopId,
      offsetMin: r.minutes.trim() === '' ? Number.NaN : Number(r.minutes),
      pickup: r.pickup,
      dropoff: r.dropoff,
    }))
    const stopErrors = routeStopErrors(stops)
    const next = { ...stopErrors, name: name.trim() ? undefined : 'Vui lòng nhập tên tuyến.' }
    setErrors(next)
    if (next.name || next.list || Object.keys(next.byIndex).length > 0) return
    setSaving(true)
    try {
      await save(existing?.routeId ?? null, { name: name.trim(), stops })
      onClose()
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        {locked && (
          <Alert color="yellow">
            Tuyến đang có chuyến mở bán: chỉ đổi được tên và trạng thái, không đổi được điểm dừng.
          </Alert>
        )}
        {failure && <Alert color="red">{failure}</Alert>}
        <TextInput
          label="Tên tuyến"
          value={name}
          error={errors.name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Stack gap={6}>
          <Group justify="space-between">
            <Text size="13px" lh={1.4} fw={600}>
              Điểm dừng theo thứ tự đi
            </Text>
            <Text size="xs" c="dimmed">
              Số phút tính từ điểm đầu
            </Text>
          </Group>
          {errors.list && (
            <Text c="red" size="sm">
              {errors.list}
            </Text>
          )}
          <div className={classes.list}>
            {rows.length === 0 && (
              <Text c="dimmed" size="sm" p="sm">
                Chưa có điểm dừng.
              </Text>
            )}
            {rows.map((row, i) => (
              <div key={row.stopId} className={classes.row}>
                <Group gap="sm" wrap="wrap">
                  <Text size="sm" c="dimmed" w={20}>
                    {i + 1}.
                  </Text>
                  <div className={classes.stop}>
                    <Text size="sm" fw={600}>
                      {row.name}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {row.place}
                    </Text>
                  </div>
                  <Group gap="sm" wrap="nowrap">
                    <TextInput
                      aria-label="Phút từ điểm đầu"
                      type="number"
                      size="xs"
                      w={70}
                      disabled={locked}
                      value={row.minutes}
                      onChange={(e) => update(i, { minutes: e.currentTarget.value })}
                    />
                    <Text size="13px" c="dimmed">
                      phút
                    </Text>
                    <Checkbox
                      label="Đón"
                      disabled={locked}
                      checked={row.pickup}
                      onChange={(e) => update(i, { pickup: e.currentTarget.checked })}
                    />
                    <Checkbox
                      label="Trả"
                      disabled={locked}
                      checked={row.dropoff}
                      onChange={(e) => update(i, { dropoff: e.currentTarget.checked })}
                    />
                  </Group>
                  {!locked && (
                    <Group gap={0} wrap="nowrap">
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        aria-label={`Đưa ${row.name} lên`}
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <IconArrowUp size={17} />
                      </ActionIcon>
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        aria-label={`Đưa ${row.name} xuống`}
                        disabled={i === rows.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <IconArrowDown size={17} />
                      </ActionIcon>
                      <ActionIcon
                        variant="subtle"
                        aria-label={`Bỏ ${row.name}`}
                        onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
                      >
                        <IconTrash size={17} />
                      </ActionIcon>
                    </Group>
                  )}
                </Group>
                {errors.byIndex[i] && (
                  <Text c="red" size="sm" ta="right">
                    {errors.byIndex[i]}
                  </Text>
                )}
              </div>
            ))}
          </div>
        </Stack>
        {!locked && <StopPicker exclude={rows.map((r) => r.stopId)} onPick={add} />}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" loading={saving}>
            Lưu tuyến
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
