import { Alert, Button, Group, NativeSelect, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { catalogErrorMessage, hasCode } from '@/areas/provider/catalog/catalogErrors'
import { FormDialog } from '@/shared/ui'
import { useFleetActions } from './api'
import { CATEGORY_LABEL, type VehicleCategory, type VehicleType } from './types'

/** Adds a vehicle type (C8), or edits `existing`. */
export function VehicleTypeDialog({
  existing,
  onClose,
}: {
  existing: VehicleType | null
  onClose: () => void
}) {
  const { saveVehicleType } = useFleetActions()
  const [name, setName] = useState(existing?.name ?? '')
  const [category, setCategory] = useState<VehicleCategory>(existing?.category ?? 'COACH')
  const [nameError, setNameError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    if (!name.trim()) return setNameError('Vui lòng nhập tên loại xe.')
    setNameError(null)
    setSaving(true)
    try {
      await saveVehicleType(existing?.vehicleTypeId ?? null, { name: name.trim(), category })
      onClose()
    } catch (e) {
      if (hasCode(e, 'VEHICLE_TYPE_NAME_TAKEN')) setNameError(catalogErrorMessage(e))
      else setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog title={existing ? 'Sửa loại xe' : 'Thêm loại xe'} size={480} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Stack>
          {failure && <Alert color="red">{failure}</Alert>}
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
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Huỷ
            </Button>
            <Button type="submit" loading={saving}>
              {existing ? 'Lưu loại xe' : 'Thêm loại xe'}
            </Button>
          </Group>
        </Stack>
      </form>
    </FormDialog>
  )
}
