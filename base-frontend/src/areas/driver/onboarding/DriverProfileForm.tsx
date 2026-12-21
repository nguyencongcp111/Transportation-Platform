import { Alert, Button, NativeSelect, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { invalidFields } from '@/shared/auth'
import { ApiError } from '@/shared/api/ApiError'
import { driverErrorMessage, isValidPlate, PHONE_PATTERN } from './driverErrors'
import type { Field, Values } from './profileFormValues'
import type { DriverProfile, DriverProfileInput, VehicleType } from './types'

const FIELD_MESSAGES: Record<Field, string> = {
  fullName: 'Vui lòng nhập họ và tên (tối đa 100 ký tự).',
  phone: 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.',
  licenseNumber: 'Vui lòng nhập số giấy phép lái xe (tối đa 20 ký tự).',
  plateNumber: 'Biển số không hợp lệ, ví dụ 30A-123.45.',
  makeModel: 'Vui lòng nhập hãng và mẫu xe.',
  color: 'Vui lòng nhập màu xe.',
  vehicleTypeCode: 'Vui lòng chọn loại xe.',
}

/** Server field names (422) mapped to the form's fields. */
const SERVER_FIELDS: Record<string, Field> = {
  fullName: 'fullName',
  phone: 'phone',
  licenseNumber: 'licenseNumber',
  'vehicle.plateNumber': 'plateNumber',
  'vehicle.makeModel': 'makeModel',
  'vehicle.color': 'color',
  'vehicle.vehicleTypeCode': 'vehicleTypeCode',
}

function validate(v: Values): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {}
  if (!v.fullName.trim() || v.fullName.trim().length > 100)
    errors.fullName = FIELD_MESSAGES.fullName
  if (!PHONE_PATTERN.test(v.phone.trim())) errors.phone = FIELD_MESSAGES.phone
  if (!v.licenseNumber.trim() || v.licenseNumber.trim().length > 20) {
    errors.licenseNumber = FIELD_MESSAGES.licenseNumber
  }
  if (!isValidPlate(v.plateNumber)) errors.plateNumber = FIELD_MESSAGES.plateNumber
  if (!v.makeModel.trim() || v.makeModel.trim().length > 100)
    errors.makeModel = FIELD_MESSAGES.makeModel
  if (!v.color.trim() || v.color.trim().length > 30) errors.color = FIELD_MESSAGES.color
  if (!v.vehicleTypeCode) errors.vehicleTypeCode = FIELD_MESSAGES.vehicleTypeCode
  return errors
}

type Props = {
  initial: Values
  vehicleTypes: VehicleType[]
  readOnly: boolean
  onSubmit: (input: DriverProfileInput) => Promise<DriverProfile>
  onSubmitted: () => void
}

export function DriverProfileForm({
  initial,
  vehicleTypes,
  readOnly,
  onSubmit,
  onSubmitted,
}: Props) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (field: Field) => (value: string) => setValues((v) => ({ ...v, [field]: value }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    const next = validate(values)
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      await onSubmit({
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        licenseNumber: values.licenseNumber.trim(),
        vehicle: {
          plateNumber: values.plateNumber.trim(),
          makeModel: values.makeModel.trim(),
          color: values.color.trim(),
          vehicleTypeCode: values.vehicleTypeCode,
        },
      })
      onSubmitted()
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined
      if (code === 'PLATE_ALREADY_REGISTERED') {
        setErrors({ plateNumber: driverErrorMessage(error) })
      } else if (code === 'VEHICLE_TYPE_NOT_FOUND') {
        setErrors({ vehicleTypeCode: driverErrorMessage(error) })
      } else if (invalidFields(error).length > 0) {
        const fieldErrors: Partial<Record<Field, string>> = {}
        for (const field of invalidFields(error)) {
          const mapped = SERVER_FIELDS[field]
          if (mapped) fieldErrors[mapped] = FIELD_MESSAGES[mapped]
        }
        setErrors(fieldErrors)
      } else {
        setFormError(driverErrorMessage(error))
      }
    } finally {
      setSaving(false)
    }
  }

  const input = (field: Field, label: string) => (
    <TextInput
      label={label}
      withAsterisk={!readOnly}
      value={values[field]}
      onChange={(e) => set(field)(e.currentTarget.value)}
      error={errors[field]}
      disabled={readOnly}
    />
  )

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        {formError && <Alert color="red">{formError}</Alert>}
        {input('fullName', 'Họ và tên')}
        {input('phone', 'Số điện thoại')}
        {input('licenseNumber', 'Số giấy phép lái xe')}
        {input('plateNumber', 'Biển số xe')}
        {input('makeModel', 'Hãng và mẫu xe')}
        {input('color', 'Màu xe')}
        <NativeSelect
          label="Loại xe"
          withAsterisk={!readOnly}
          value={values.vehicleTypeCode}
          onChange={(e) => set('vehicleTypeCode')(e.currentTarget.value)}
          error={errors.vehicleTypeCode}
          disabled={readOnly}
          data={[
            { value: '', label: 'Chọn loại xe' },
            ...vehicleTypes.map((t) => ({ value: t.code, label: t.name })),
          ]}
        />
        {!readOnly && (
          <Button type="submit" loading={saving}>
            Nộp hồ sơ
          </Button>
        )}
      </Stack>
    </form>
  )
}
