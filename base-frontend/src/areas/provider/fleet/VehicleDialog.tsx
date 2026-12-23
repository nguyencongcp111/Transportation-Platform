import { Alert, Button, Group, NativeSelect, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { catalogErrorMessage, hasCode } from '@/areas/provider/catalog/catalogErrors'
import { FormDialog } from '@/shared/ui'
import { useFleetActions, useSeatLayouts, useVehicleTypes } from './api'
import { CATEGORY_LABEL, isValidPlate, type Vehicle } from './types'

/** Adds a coach or limousine (C11), or edits `existing`. */
export function VehicleDialog({
  existing,
  onClose,
}: {
  existing: Vehicle | null
  onClose: () => void
}) {
  const types = useVehicleTypes()
  const layouts = useSeatLayouts()
  const { saveVehicle } = useFleetActions()
  const [plate, setPlate] = useState(existing?.plate ?? '')
  const [typeId, setTypeId] = useState(existing?.vehicleType.vehicleTypeId ?? '')
  const [layoutId, setLayoutId] = useState(existing?.layout.layoutId ?? '')
  const [plateError, setPlateError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const loadError = types.error ?? layouts.error

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    if (!isValidPlate(plate)) return setPlateError('Biển số không hợp lệ, ví dụ 29F-123.45.')
    setPlateError(null)
    if (!typeId || !layoutId) return setFailure('Chọn loại xe và sơ đồ ghế.')
    setSaving(true)
    try {
      await saveVehicle(existing?.vehicleId ?? null, {
        plate: plate.trim(),
        vehicleTypeId: typeId,
        layoutId,
      })
      onClose()
    } catch (e) {
      if (hasCode(e, 'PLATE_ALREADY_REGISTERED')) setPlateError(catalogErrorMessage(e))
      else setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog
      title={existing ? `Sửa xe ${existing.plate}` : 'Thêm xe'}
      size={480}
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate>
        <Stack>
          {existing?.inUse && (
            <Alert color="yellow">Xe đang có chuyến mở bán: không đổi được sơ đồ ghế.</Alert>
          )}
          {loadError && <Alert color="red">{catalogErrorMessage(loadError)}</Alert>}
          {failure && <Alert color="red">{failure}</Alert>}
          <TextInput
            label="Biển số"
            description="Ví dụ 29F-123.45."
            inputWrapperOrder={['label', 'input', 'description', 'error']}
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
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Huỷ
            </Button>
            <Button type="submit" loading={saving}>
              {existing ? 'Lưu xe' : 'Thêm xe'}
            </Button>
          </Group>
        </Stack>
      </form>
    </FormDialog>
  )
}
