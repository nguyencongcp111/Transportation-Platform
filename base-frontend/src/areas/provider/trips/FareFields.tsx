import { SimpleGrid, TextInput } from '@mantine/core'
import { formatVnd } from '@/shared/lib/format'
import { isValidFare } from './tripRules'

/** One price field per seat class of the chosen vehicle. */
export function FareFields({
  classes,
  values,
  showErrors,
  onChange,
  disabled,
}: {
  classes: { seatClassId: string; name: string }[]
  values: Record<string, string>
  showErrors: boolean
  onChange: (seatClassId: string, value: string) => void
  disabled: boolean
}) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }}>
      {classes.map(({ seatClassId, name }) => {
        const value = values[seatClassId] ?? ''
        const valid = isValidFare(value)
        return (
          <TextInput
            key={seatClassId}
            label={`Giá vé ${name}`}
            inputMode="numeric"
            disabled={disabled}
            value={value}
            description={valid ? formatVnd(Number(value)) : 'Số tiền VND, ví dụ 250000'}
            error={showErrors && !valid && 'Giá từ 1.000 đến 100.000.000 ₫.'}
            onChange={(e) => onChange(seatClassId, e.currentTarget.value)}
          />
        )
      })}
    </SimpleGrid>
  )
}
