import {
  Alert,
  Button,
  Card,
  Group,
  NativeSelect,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { catalogErrorMessage, hasCode } from '@/areas/provider/catalog/catalogErrors'
import { useFleetActions, useSeatClasses, useVehicleTypes } from '@/areas/provider/fleet/api'
import {
  CATEGORY_LABEL,
  type SeatClass,
  type VehicleCategory,
  type VehicleType,
} from '@/areas/provider/fleet/types'
import { ErrorFallback, PageHeader } from '@/shared/ui'

/** Task 17: seat classes with amenities (C9) and vehicle types (C8). */
export function FleetSettingsPage() {
  return (
    <Stack>
      <PageHeader title="Hạng ghế & loại xe" />
      <SeatClassCard />
      <VehicleTypeCard />
    </Stack>
  )
}

const splitAmenities = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
  ),
]

function SeatClassCard() {
  const query = useSeatClasses()
  const { saveSeatClass } = useFleetActions()
  const [editing, setEditing] = useState<SeatClass | null>(null)
  const [name, setName] = useState('')
  const [amenities, setAmenities] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function edit(seatClass: SeatClass | null) {
    setEditing(seatClass)
    setName(seatClass?.name ?? '')
    setAmenities(seatClass?.amenities.join(', ') ?? '')
    setNameError(null)
    setFailure(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    const list = splitAmenities(amenities)
    if (!name.trim()) return setNameError('Vui lòng nhập tên hạng ghế.')
    if (list.length > 10 || list.some((a) => a.length > 40))
      return setFailure('Tối đa 10 tiện ích, mỗi tiện ích tối đa 40 ký tự.')
    setNameError(null)
    setSaving(true)
    try {
      await saveSeatClass(editing?.seatClassId ?? null, { name: name.trim(), amenities: list })
      edit(null)
    } catch (e) {
      if (hasCode(e, 'SEAT_CLASS_NAME_TAKEN')) setNameError(catalogErrorMessage(e))
      else setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card withBorder>
      <Stack>
        <Title order={2} size="h4">
          Hạng ghế
        </Title>
        {query.isError ? (
          <ErrorFallback
            message={catalogErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Table>
            <Table.Tbody>
              {(query.data ?? []).map((c) => (
                <Table.Tr key={c.seatClassId}>
                  <Table.Td>{c.name}</Table.Td>
                  <Table.Td>
                    <Text size="sm" c="dimmed">
                      {c.amenities.join(', ') || '—'}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Group justify="flex-end">
                      <Button
                        size="xs"
                        variant="subtle"
                        aria-label={`Sửa ${c.name}`}
                        onClick={() => edit(c)}
                      >
                        Sửa
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
        <form onSubmit={submit} noValidate>
          <Stack gap="xs">
            {failure && <Alert color="red">{failure}</Alert>}
            <Group align="flex-start" grow>
              <TextInput
                label="Tên hạng ghế"
                value={name}
                error={nameError}
                onChange={(e) => setName(e.currentTarget.value)}
              />
              <TextInput
                label="Tiện ích (cách nhau bởi dấu phẩy)"
                placeholder="Wifi, Nước uống, Chăn"
                value={amenities}
                onChange={(e) => setAmenities(e.currentTarget.value)}
              />
            </Group>
            <Group justify="flex-end">
              {editing && (
                <Button variant="default" onClick={() => edit(null)}>
                  Huỷ
                </Button>
              )}
              <Button type="submit" loading={saving}>
                {editing ? 'Lưu hạng ghế' : 'Thêm hạng ghế'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}

function VehicleTypeCard() {
  const query = useVehicleTypes()
  const { saveVehicleType } = useFleetActions()
  const [editing, setEditing] = useState<VehicleType | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<VehicleCategory>('COACH')
  const [nameError, setNameError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function edit(type: VehicleType | null) {
    setEditing(type)
    setName(type?.name ?? '')
    setCategory(type?.category ?? 'COACH')
    setNameError(null)
    setFailure(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    if (!name.trim()) return setNameError('Vui lòng nhập tên loại xe.')
    setNameError(null)
    setSaving(true)
    try {
      await saveVehicleType(editing?.vehicleTypeId ?? null, { name: name.trim(), category })
      edit(null)
    } catch (e) {
      if (hasCode(e, 'VEHICLE_TYPE_NAME_TAKEN')) setNameError(catalogErrorMessage(e))
      else setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card withBorder>
      <Stack>
        <Title order={2} size="h4">
          Loại xe
        </Title>
        {query.isError ? (
          <ErrorFallback
            message={catalogErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Table>
            <Table.Tbody>
              {(query.data ?? []).map((t) => (
                <Table.Tr key={t.vehicleTypeId}>
                  <Table.Td>{t.name}</Table.Td>
                  <Table.Td>{CATEGORY_LABEL[t.category]}</Table.Td>
                  <Table.Td>
                    <Group justify="flex-end">
                      <Button
                        size="xs"
                        variant="subtle"
                        aria-label={`Sửa ${t.name}`}
                        onClick={() => edit(t)}
                      >
                        Sửa
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
        <form onSubmit={submit} noValidate>
          <Stack gap="xs">
            {failure && <Alert color="red">{failure}</Alert>}
            <Group align="flex-start" grow>
              <TextInput
                label="Tên loại xe"
                value={name}
                error={nameError}
                onChange={(e) => setName(e.currentTarget.value)}
              />
              <NativeSelect
                label="Loại"
                value={category}
                onChange={(e) => setCategory(e.currentTarget.value as VehicleCategory)}
                data={[
                  { value: 'COACH', label: CATEGORY_LABEL.COACH },
                  { value: 'LIMOUSINE', label: CATEGORY_LABEL.LIMOUSINE },
                ]}
              />
            </Group>
            <Group justify="flex-end">
              {editing && (
                <Button variant="default" onClick={() => edit(null)}>
                  Huỷ
                </Button>
              )}
              <Button type="submit" loading={saving}>
                {editing ? 'Lưu loại xe' : 'Thêm loại xe'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Card>
  )
}
