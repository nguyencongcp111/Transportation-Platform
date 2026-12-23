import {
  Alert,
  Button,
  Divider,
  Loader,
  NativeSelect,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { IconArrowLeft } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { useFleetActions, useSeatClasses, useSeatLayout } from '@/areas/provider/fleet/api'
import { SeatMap } from '@/areas/provider/fleet/SeatMap'
import { cleanSeatName, seatNameError } from '@/areas/provider/fleet/seatNames'
import { layoutSize, type SeatLayout } from '@/areas/provider/fleet/types'
import { ErrorFallback, PageFrame, Panel } from '@/shared/ui'
import classes from './SeatLayoutDetailPage.module.css'

const describe = ({ seats, seatCount }: SeatLayout) => {
  const largest = (values: number[]) => Math.max(0, ...values)
  const size = layoutSize({
    decks: largest(seats.map((s) => s.deck)),
    rows: largest(seats.map((s) => s.rowNo)),
    cols: largest(seats.map((s) => s.colNo)),
  })
  return `${size} · ${seatCount} chỗ`
}

/** Renames seats and moves them to another class; locked while a trip using the layout is on sale (C5). */
export function SeatLayoutDetailPage() {
  const { layoutId = '' } = useParams()
  const query = useSeatLayout(layoutId)
  const layout = query.data

  return (
    <PageFrame
      title={layout?.name ?? 'Sơ đồ ghế'}
      description={layout && describe(layout)}
      actions={
        <Button
          component={Link}
          to="/provider/seat-layouts"
          variant="default"
          leftSection={<IconArrowLeft size={16} />}
        >
          Danh sách sơ đồ
        </Button>
      }
      toolbar={
        layout?.inUse && (
          <Alert color="yellow">
            Sơ đồ đang dùng cho chuyến mở bán, không đổi được tên ghế và hạng ghế.
          </Alert>
        )
      }
      scroll
    >
      {layout ? (
        <LayoutEditor key={layout.layoutId} layout={layout} />
      ) : (
        <Panel center>
          {query.isPending ? (
            <Loader aria-label="Đang tải sơ đồ" />
          ) : (
            <ErrorFallback
              message={catalogErrorMessage(query.error)}
              onRetry={() => void query.refetch()}
            />
          )}
        </Panel>
      )}
    </PageFrame>
  )
}

function LayoutEditor({ layout }: { layout: SeatLayout }) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const codes = layout.seats.map((s) => s.seatCode).filter((code) => selected.has(code))

  function toggle(code: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  return (
    <div className={layout.inUse ? undefined : classes.columns}>
      <Panel className={classes.map}>
        <SeatMap
          seats={layout.seats}
          selected={selected}
          onToggle={toggle}
          disabled={layout.inUse}
        />
      </Panel>
      {!layout.inUse && (
        <Panel p={20}>
          <Stack gap="sm">
            <Title order={2} fz={16} fw={600}>
              {codes.length === 0
                ? 'Chọn ghế để đổi tên hoặc hạng'
                : codes.length === 1
                  ? `Ghế đang chọn: ${codes[0]}`
                  : `Đang chọn ${codes.length} ghế`}
            </Title>
            {codes.length === 1 && (
              <>
                <RenameSeat
                  key={codes[0]}
                  layout={layout}
                  code={codes[0]}
                  onRenamed={(code) => setSelected(new Set([code]))}
                />
                <Divider />
              </>
            )}
            <MoveSeats layout={layout} codes={codes} onMoved={() => setSelected(new Set())} />
          </Stack>
        </Panel>
      )}
    </div>
  )
}

function RenameSeat({
  layout,
  code,
  onRenamed,
}: {
  layout: SeatLayout
  code: string
  onRenamed: (code: string) => void
}) {
  const { renameSeat } = useFleetActions()
  const [name, setName] = useState(code)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const next = cleanSeatName(name)
    const others = layout.seats.map((s) => s.seatCode).filter((c) => c !== code)
    const problem = seatNameError(next, others)
    setError(problem)
    if (problem || next === code) return
    setSaving(true)
    try {
      await renameSeat(layout.layoutId, code, next)
      onRenamed(next)
    } catch (e) {
      setError(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="sm">
        <TextInput
          label="Tên ghế"
          value={name}
          error={error}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Button type="submit" loading={saving}>
          Đổi tên
        </Button>
      </Stack>
    </form>
  )
}

function MoveSeats({
  layout,
  codes,
  onMoved,
}: {
  layout: SeatLayout
  codes: string[]
  onMoved: () => void
}) {
  const seatClasses = useSeatClasses()
  const { assignSeats } = useFleetActions()
  const [target, setTarget] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function apply() {
    setFailure(null)
    setSaving(true)
    try {
      await assignSeats(
        layout.layoutId,
        codes.map((seatCode) => ({ seatCode, seatClassId: target })),
      )
      onMoved()
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <NativeSelect
        label="Đổi sang hạng"
        value={target}
        onChange={(e) => setTarget(e.currentTarget.value)}
        data={[
          { value: '', label: 'Chọn hạng ghế' },
          ...(seatClasses.data ?? []).map((c) => ({ value: c.seatClassId, label: c.name })),
        ]}
      />
      {failure && (
        <Text c="red" size="sm">
          {failure}
        </Text>
      )}
      <Button
        variant="light"
        disabled={codes.length === 0 || !target}
        loading={saving}
        onClick={() => void apply()}
      >
        Áp dụng cho {codes.length} ghế
      </Button>
    </>
  )
}
