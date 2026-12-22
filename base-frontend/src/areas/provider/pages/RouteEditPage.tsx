import {
  ActionIcon,
  Alert,
  Button,
  Card,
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
import { ErrorFallback, PageHeader } from '@/shared/ui'

type Row = { stopId: string; name: string; minutes: string; pickup: boolean; dropoff: boolean }

/** Task 16: create or edit a route; stops are kept in travel order (plan C4). */
export function RouteEditPage() {
  const { routeId } = useParams()
  const query = useRoute(routeId)

  if (routeId && query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải tuyến" />
      </Center>
    )
  }
  if (routeId && query.isError) {
    return (
      <ErrorFallback
        message={catalogErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  return <RouteForm key={routeId ?? 'new'} existing={routeId ? (query.data ?? null) : null} />
}

function rowsOf(route: Route | null): Row[] {
  return (route?.stops ?? []).map((s) => ({
    stopId: s.stopId,
    name: s.name,
    minutes: String(s.offsetMin),
    pickup: s.pickup,
    dropoff: s.dropoff,
  }))
}

function RouteForm({ existing }: { existing: Route | null }) {
  const navigate = useNavigate()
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
      navigate('/provider/routes')
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        <PageHeader title={existing ? existing.name : 'Thêm tuyến'} />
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
        <Card withBorder>
          <Stack gap="sm">
            <Text fw={600}>Điểm dừng theo thứ tự đi</Text>
            {errors.list && (
              <Text c="red" size="sm">
                {errors.list}
              </Text>
            )}
            {rows.length === 0 && (
              <Text c="dimmed" size="sm">
                Chưa có điểm dừng.
              </Text>
            )}
            {rows.map((row, i) => (
              <Stack key={row.stopId} gap={4}>
                <Group align="flex-end" wrap="wrap">
                  <Text w={24}>{i + 1}.</Text>
                  <Text miw={180} fw={500}>
                    {row.name}
                  </Text>
                  <TextInput
                    label="Phút từ điểm đầu"
                    type="number"
                    w={150}
                    disabled={locked}
                    value={row.minutes}
                    onChange={(e) => update(i, { minutes: e.currentTarget.value })}
                  />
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
                  {!locked && (
                    <Group gap={4}>
                      <ActionIcon
                        variant="subtle"
                        aria-label={`Đưa ${row.name} lên`}
                        onClick={() => move(i, -1)}
                      >
                        <IconArrowUp size={16} />
                      </ActionIcon>
                      <ActionIcon
                        variant="subtle"
                        aria-label={`Đưa ${row.name} xuống`}
                        onClick={() => move(i, 1)}
                      >
                        <IconArrowDown size={16} />
                      </ActionIcon>
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        aria-label={`Bỏ ${row.name}`}
                        onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Group>
                  )}
                </Group>
                {errors.byIndex[i] && (
                  <Text c="red" size="sm">
                    {errors.byIndex[i]}
                  </Text>
                )}
              </Stack>
            ))}
          </Stack>
        </Card>
        {!locked && <StopPicker exclude={rows.map((r) => r.stopId)} onPick={add} />}
        <Group justify="flex-end">
          <Button variant="default" onClick={() => navigate('/provider/routes')}>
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
