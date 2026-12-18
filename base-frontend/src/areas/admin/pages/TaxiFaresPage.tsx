import {
  Alert,
  Button,
  Card,
  Center,
  Loader,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { addFareRule, useFareHistory, useTaxiVehicleTypes } from '@/areas/admin/taxi/api'
import { adminTaxiErrorMessage } from '@/areas/admin/taxi/adminTaxiErrors'
import type { NewFareRule, TaxiVehicleType } from '@/areas/admin/taxi/types'
import { formatDate, formatVnd } from '@/shared/lib/format'
import { ErrorFallback, PageHeader } from '@/shared/ui'

const MAX = 10_000_000
type Field = keyof NewFareRule
const FIELDS: { field: Field; label: string; min: number }[] = [
  { field: 'baseFare', label: 'Giá mở cửa (đ)', min: 0 },
  { field: 'pricePerKm', label: 'Giá mỗi km (đ)', min: 0 },
  { field: 'pricePerMinute', label: 'Giá mỗi phút (đ)', min: 0 },
  { field: 'minimumFare', label: 'Giá tối thiểu (đ)', min: 1 },
]

export function TaxiFaresPage() {
  const query = useTaxiVehicleTypes()
  return (
    <Stack>
      <PageHeader
        title="Bảng giá taxi"
        description="Giá = max(giá tối thiểu, giá mở cửa + giá/km × km + giá/phút × phút dự kiến)."
      />
      {query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tải bảng giá" />
        </Center>
      ) : query.isError ? (
        <ErrorFallback
          message={adminTaxiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          {query.data.map((type) => (
            <FareCard key={type.code} type={type} />
          ))}
        </SimpleGrid>
      )}
    </Stack>
  )
}

function FareCard({ type }: { type: TaxiVehicleType }) {
  const queryClient = useQueryClient()
  const history = useFareHistory(type.code)
  const [values, setValues] = useState<Record<Field, string>>({
    baseFare: '',
    pricePerKm: '',
    pricePerMinute: '',
    minimumFare: '',
  })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const fare = type.currentFare

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const next: Partial<Record<Field, string>> = {}
    const parsed = {} as NewFareRule
    for (const { field, min } of FIELDS) {
      const raw = values[field].trim()
      const value = Number(raw)
      if (!/^\d+$/.test(raw) || value < min || value > MAX) {
        next[field] =
          field === 'minimumFare'
            ? 'Giá tối thiểu từ 1 đến 10.000.000 đồng.'
            : 'Giá từ 0 đến 10.000.000 đồng.'
      }
      parsed[field] = value
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      await addFareRule(type.code, parsed)
      setValues({ baseFare: '', pricePerKm: '', pricePerMinute: '', minimumFare: '' })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'taxi', 'vehicle-types'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'taxi', 'fare-rules', type.code] }),
      ])
    } catch (e) {
      setError(adminTaxiErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card component="section" aria-label={type.name} withBorder>
      <Stack>
        <Title order={3} size="h4">
          {type.name}
        </Title>
        <Text size="sm">
          Phiên bản {fare.version} · mở cửa {formatVnd(fare.baseFare)} ·{' '}
          {formatVnd(fare.pricePerKm)}/km · {formatVnd(fare.pricePerMinute)}/phút · tối thiểu{' '}
          {formatVnd(fare.minimumFare)}
        </Text>
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="xs">
            {error && <Alert color="red">{error}</Alert>}
            {FIELDS.map(({ field, label }) => (
              <TextInput
                key={field}
                label={label}
                inputMode="numeric"
                value={values[field]}
                onChange={(e) => {
                  const value = e.currentTarget.value
                  setValues((v) => ({ ...v, [field]: value }))
                }}
                error={errors[field]}
              />
            ))}
            <Button type="submit" loading={saving}>
              Thêm bảng giá mới
            </Button>
          </Stack>
        </form>
        {history.data && history.data.length > 0 && (
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Phiên bản</Table.Th>
                <Table.Th>Tối thiểu</Table.Th>
                <Table.Th>Hiệu lực từ</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {history.data.map((rule) => (
                <Table.Tr key={rule.version}>
                  <Table.Td>{rule.version}</Table.Td>
                  <Table.Td>{formatVnd(rule.minimumFare)}</Table.Td>
                  <Table.Td>{formatDate(rule.effectiveFrom)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Card>
  )
}
