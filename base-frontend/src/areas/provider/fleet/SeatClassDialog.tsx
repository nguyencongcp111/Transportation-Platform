import { Alert, Button, Group, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { catalogErrorMessage, hasCode } from '@/areas/provider/catalog/catalogErrors'
import { FormDialog } from '@/shared/ui'
import { useFleetActions } from './api'
import type { SeatClass } from './types'

const splitAmenities = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
  ),
]

/** Adds a seat class with its amenities (C9), or edits `existing`. */
export function SeatClassDialog({
  existing,
  onClose,
}: {
  existing: SeatClass | null
  onClose: () => void
}) {
  const { saveSeatClass } = useFleetActions()
  const [name, setName] = useState(existing?.name ?? '')
  const [amenities, setAmenities] = useState(existing?.amenities.join(', ') ?? '')
  const [nameError, setNameError] = useState<string | null>(null)
  const [amenitiesError, setAmenitiesError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    const list = splitAmenities(amenities)
    const tooMuch = list.length > 10 || list.some((a) => a.length > 40)
    setNameError(name.trim() ? null : 'Vui lòng nhập tên hạng ghế.')
    setAmenitiesError(tooMuch ? 'Tối đa 10 tiện ích, mỗi tiện ích tối đa 40 ký tự.' : null)
    if (!name.trim() || tooMuch) return
    setSaving(true)
    try {
      await saveSeatClass(existing?.seatClassId ?? null, { name: name.trim(), amenities: list })
      onClose()
    } catch (e) {
      if (hasCode(e, 'SEAT_CLASS_NAME_TAKEN')) setNameError(catalogErrorMessage(e))
      else setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog title={existing ? 'Sửa hạng ghế' : 'Thêm hạng ghế'} size={480} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Stack>
          {failure && <Alert color="red">{failure}</Alert>}
          <TextInput
            label="Tên hạng ghế"
            value={name}
            error={nameError}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <TextInput
            label="Tiện ích"
            placeholder="Wifi, Nước uống, Chăn"
            description="Cách nhau bởi dấu phẩy. Tối đa 10 tiện ích, mỗi tiện ích tối đa 40 ký tự."
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            value={amenities}
            error={amenitiesError}
            onChange={(e) => setAmenities(e.currentTarget.value)}
          />
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Huỷ
            </Button>
            <Button type="submit" loading={saving}>
              {existing ? 'Lưu hạng ghế' : 'Thêm hạng ghế'}
            </Button>
          </Group>
        </Stack>
      </form>
    </FormDialog>
  )
}
