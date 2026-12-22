import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  NativeSelect,
  Stack,
  Table,
  TextInput,
  Title,
} from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { catalogErrorMessage, hasCode } from '@/areas/provider/catalog/catalogErrors'
import { STATUS_LABEL } from '@/areas/provider/catalog/types'
import {
  useFleetActions,
  useSeatLayouts,
  useVehicleTypes,
  useVehicles,
} from '@/areas/provider/fleet/api'
import { CATEGORY_LABEL, isValidPlate, type Vehicle } from '@/areas/provider/fleet/types'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'

/** Task 17: the provider's coaches and limousines (plan C11). */
export function VehicleListPage() {
  const vehicles = useVehicles()
  const { setVehicleStatus } = useFleetActions()
  const [editing, setEditing] = useState<Vehicle | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  async function toggle(v: Vehicle) {
    setFailure(null)
    try {
      await setVehicleStatus(v.vehicleId, v.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    }
  }

  return (
    <Stack>
      <PageHeader title="Xe" />
      {failure && <Alert color="red">{failure}</Alert>}
      {vehicles.isError ? (
        <ErrorFallback
          message={catalogErrorMessage(vehicles.error)}
          onRetry={() => void vehicles.refetch()}
        />
      ) : (vehicles.data ?? []).length === 0 && !vehicles.isPending ? (
        <EmptyState title="Chưa có xe" description="Thêm xe đầu tiên bằng form bên dưới." />
      ) : (
        <Table.ScrollContainer minWidth={720}>
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Biển số</Table.Th>
                <Table.Th>Loại xe</Table.Th>
                <Table.Th>Sơ đồ ghế</Table.Th>
                <Table.Th>Trạng thái</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {(vehicles.data ?? []).map((v) => (
                <Table.Tr key={v.vehicleId}>
                  <Table.Td>{v.plate}</Table.Td>
                  <Table.Td>
                    {v.vehicleType.name}{' '}
                    <Badge
                      variant="light"
                      color={v.vehicleType.category === 'LIMOUSINE' ? 'grape' : 'blue'}
                    >
                      {CATEGORY_LABEL[v.vehicleType.category]}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    {v.layout.name} ({v.layout.seatCount} chỗ)
                  </Table.Td>
                  <Table.Td>
                    <Badge color={v.status === 'ACTIVE' ? 'green' : 'gray'}>
                      {STATUS_LABEL[v.status]}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group justify="flex-end" gap="xs">
                      <Button
                        size="xs"
                        variant="subtle"
                        aria-label={`Sửa ${v.plate}`}
                        onClick={() => setEditing(v)}
                      >
                        Sửa
                      </Button>
                      <Button
                        size="xs"
                        variant="light"
                        color={v.status === 'ACTIVE' ? 'red' : 'green'}
                        onClick={() => void toggle(v)}
                      >
                        {v.status === 'ACTIVE' ? 'Ngừng dùng' : 'Dùng lại'}
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <VehicleForm
        key={editing?.vehicleId ?? 'new'}
        editing={editing}
        onDone={() => setEditing(null)}
      />
    </Stack>
  )
}

function VehicleForm({ editing, onDone }: { editing: Vehicle | null; onDone: () => void }) {
  const types = useVehicleTypes()
  const layouts = useSeatLayouts()
  const { saveVehicle } = useFleetActions()
  const [plate, setPlate] = useState(editing?.plate ?? '')
  const [typeId, setTypeId] = useState(editing?.vehicleType.vehicleTypeId ?? '')
  const [layoutId, setLayoutId] = useState(editing?.layout.layoutId ?? '')
  const [plateError, setPlateError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    if (!isValidPlate(plate)) return setPlateError('Biển số không hợp lệ, ví dụ 29F-123.45.')
    setPlateError(null)
    if (!typeId || !layoutId) return setFailure('Chọn loại xe và sơ đồ ghế.')
    setSaving(true)
    try {
      await saveVehicle(editing?.vehicleId ?? null, {
        plate: plate.trim(),
        vehicleTypeId: typeId,
        layoutId,
      })
      if (!editing) {
        setPlate('')
        setTypeId('')
        setLayoutId('')
      }
      onDone()
    } catch (e) {
      if (hasCode(e, 'PLATE_ALREADY_REGISTERED')) setPlateError(catalogErrorMessage(e))
      else setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card withBorder>
      <form onSubmit={submit} noValidate>
        <Stack gap="xs">
          <Title order={2} size="h4">
            {editing ? `Sửa xe ${editing.plate}` : 'Thêm xe'}
          </Title>
          {editing?.inUse && (
            <Alert color="yellow">Xe đang có chuyến mở bán: không đổi được sơ đồ ghế.</Alert>
          )}
          {failure && <Alert color="red">{failure}</Alert>}
          <Group grow align="flex-start">
            <TextInput
              label="Biển số"
              placeholder="29F-123.45"
              value={plate}
              error={plateError}
              onChange={(e) => setPlate(e.currentTarget.value)}
            />
            <NativeSelect
              label="Loại xe"
              value={typeId}
              onChange={(e) => setTypeId(e.currentTarget.value)}
              data={[
                { value: '', label: 'Chọn loại xe' },
                ...(types.data ?? []).map((t) => ({
                  value: t.vehicleTypeId,
                  label: `${t.name} · ${CATEGORY_LABEL[t.category]}`,
                })),
              ]}
            />
            <NativeSelect
              label="Sơ đồ ghế"
              value={layoutId}
              onChange={(e) => setLayoutId(e.currentTarget.value)}
              data={[
                { value: '', label: 'Chọn sơ đồ' },
                ...(layouts.data ?? []).map((l) => ({
                  value: l.layoutId,
                  label: `${l.name} (${l.seatCount} chỗ)`,
                })),
              ]}
            />
          </Group>
          <Group justify="flex-end">
            {editing && (
              <Button variant="default" onClick={onDone}>
                Huỷ
              </Button>
            )}
            <Button type="submit" loading={saving}>
              {editing ? 'Lưu xe' : 'Thêm xe'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  )
}
