import {
  Alert,
  Button,
  Group,
  NativeSelect,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { FormDialog } from '@/shared/ui'
import { adminTaxiErrorMessage } from './adminTaxiErrors'
import { addFareRule } from './api'
import type { NewFareRule, TaxiVehicleType } from './types'

const MAX = 10_000_000
type Field = keyof NewFareRule
const FIELDS: { field: Field; label: string; min: number }[] = [
  { field: 'baseFare', label: 'Giá mở cửa (đ)', min: 0 },
  { field: 'pricePerKm', label: 'Giá mỗi km (đ)', min: 0 },
  { field: 'pricePerMinute', label: 'Giá mỗi phút (đ)', min: 0 },
  { field: 'minimumFare', label: 'Giá tối thiểu (đ)', min: 1 },
]

/** "14000" or "14.000" → 14000; anything else → NaN. */
const parseAmount = (raw: string) =>
  /^(\d+|\d{1,3}(\.\d{3})+)$/.test(raw.trim()) ? Number(raw.replaceAll('.', '')) : NaN

/** Adds a fare version for one vehicle type; it applies at once and replaces the current one. */
export function FareRuleDialog({
  types,
  onClose,
}: {
  types: TaxiVehicleType[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [code, setCode] = useState(types[0]?.code ?? '')
  const [values, setValues] = useState<Record<Field, string>>({
    baseFare: '',
    pricePerKm: '',
    pricePerMinute: '',
    minimumFare: '',
  })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    const invalid: Partial<Record<Field, string>> = {}
    const rule = {} as NewFareRule
    for (const { field, min } of FIELDS) {
      const value = parseAmount(values[field])
      if (!(value >= min && value <= MAX)) {
        invalid[field] =
          field === 'minimumFare'
            ? 'Giá tối thiểu từ 1 đến 10.000.000 đồng.'
            : 'Giá từ 0 đến 10.000.000 đồng.'
      }
      rule[field] = value
    }
    setErrors(invalid)
    if (Object.keys(invalid).length > 0) return
    setSaving(true)
    try {
      await addFareRule(code, rule)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'taxi'] })
      onClose()
    } catch (e) {
      setFailure(adminTaxiErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog title="Thêm bảng giá mới" size={560} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Stack>
          {failure && <Alert color="red">{failure}</Alert>}
          <NativeSelect
            label="Loại xe"
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
            data={types.map((type) => ({ value: type.code, label: type.name }))}
          />
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
            {FIELDS.map(({ field, label }) => (
              <TextInput
                key={field}
                label={label}
                inputMode="numeric"
                value={values[field]}
                error={errors[field]}
                onChange={(e) => {
                  const value = e.currentTarget.value
                  setValues((current) => ({ ...current, [field]: value }))
                }}
              />
            ))}
          </SimpleGrid>
          <Text size="sm" c="dimmed">
            Giá từ 0 đến 10.000.000 đồng, giá tối thiểu từ 1 đồng.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Huỷ
            </Button>
            <Button type="submit" loading={saving}>
              Thêm bảng giá mới
            </Button>
          </Group>
        </Stack>
      </form>
    </FormDialog>
  )
}
