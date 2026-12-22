import { Alert, Button, Card, Center, Group, Loader, NativeSelect, Stack } from '@mantine/core'
import { useState } from 'react'
import { useParams } from 'react-router'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { useFleetActions, useSeatClasses, useSeatLayout } from '@/areas/provider/fleet/api'
import { SeatMap } from '@/areas/provider/fleet/SeatMap'
import { ErrorFallback, PageHeader } from '@/shared/ui'

/** Task 17: move seats to another class; locked while a trip using the layout is on sale (C5). */
export function SeatLayoutDetailPage() {
  const { layoutId = '' } = useParams()
  const query = useSeatLayout(layoutId)
  const seatClasses = useSeatClasses()
  const { assignSeats } = useFleetActions()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [target, setTarget] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải sơ đồ" />
      </Center>
    )
  }
  if (query.isError) {
    return (
      <ErrorFallback
        message={catalogErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  const layout = query.data

  function toggle(code: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  async function apply() {
    setFailure(null)
    setSaving(true)
    try {
      const codes = layout.seats.map((s) => s.seatCode).filter((c) => selected.has(c))
      await assignSeats(
        layout.layoutId,
        codes.map((seatCode) => ({ seatCode, seatClassId: target })),
      )
      setSelected(new Set())
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack>
      <PageHeader title={layout.name} description={`${layout.seatCount} chỗ`} />
      {layout.inUse && (
        <Alert color="yellow">Sơ đồ đang dùng cho chuyến mở bán, không đổi được hạng ghế.</Alert>
      )}
      {failure && <Alert color="red">{failure}</Alert>}
      <Card withBorder>
        <SeatMap
          seats={layout.seats}
          selected={selected}
          onToggle={toggle}
          disabled={layout.inUse}
        />
      </Card>
      {!layout.inUse && (
        <Group align="flex-end">
          <NativeSelect
            label="Đổi sang hạng"
            value={target}
            onChange={(e) => setTarget(e.currentTarget.value)}
            data={[
              { value: '', label: 'Chọn hạng ghế' },
              ...(seatClasses.data ?? []).map((c) => ({ value: c.seatClassId, label: c.name })),
            ]}
          />
          <Button
            disabled={selected.size === 0 || !target}
            loading={saving}
            onClick={() => void apply()}
          >
            Áp dụng cho {selected.size} ghế
          </Button>
        </Group>
      )}
    </Stack>
  )
}
