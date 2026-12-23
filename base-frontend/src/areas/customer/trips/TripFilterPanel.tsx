import {
  Button,
  Card,
  Checkbox,
  Group,
  NativeSelect,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core'
import { useDisclosure, useId } from '@mantine/hooks'
import { useState, type KeyboardEvent } from 'react'
import { formatVnd } from '@/shared/lib/format'
import classes from './TripFilterPanel.module.css'
import {
  filterCount,
  TIME_WINDOWS,
  TRIP_SORTS,
  VEHICLE_CATEGORIES,
  writeFilters,
  type TripFilterValues,
} from './tripFilters'
import type { TripFacets } from './types'

type Props = {
  values: TripFilterValues
  /** Missing while the first search is loading or has failed. */
  facets?: TripFacets
  onChange: (changes: Partial<TripFilterValues>) => void
  onClear: () => void
}

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

const timeLabels = Object.fromEntries(
  Object.entries(TIME_WINDOWS).map(([key, { label }]) => [key, label]),
)

export function TripFilterPanel({ values, facets, onChange, onClear }: Props) {
  const [opened, { toggle }] = useDisclosure()
  const panelId = useId()
  const count = filterCount(values)
  const providers = facets?.providers ?? []

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="flex-end">
        <NativeSelect
          label="Sắp xếp"
          value={values.sort}
          onChange={(e) => onChange({ sort: e.currentTarget.value as TripFilterValues['sort'] })}
          data={options(TRIP_SORTS)}
        />
        <Group gap="xs">
          {count > 0 && (
            <Button variant="subtle" onClick={onClear}>
              Xoá bộ lọc
            </Button>
          )}
          <Button
            hiddenFrom="sm"
            variant="default"
            aria-expanded={opened}
            aria-controls={panelId}
            onClick={toggle}
          >
            {count > 0 ? `Bộ lọc (${count})` : 'Bộ lọc'}
          </Button>
        </Group>
      </Group>
      <Card id={panelId} withBorder className={`${classes.panel} ${opened ? classes.open : ''}`}>
        <Stack gap="sm">
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <NativeSelect
              label="Loại xe"
              value={values.category ?? ''}
              onChange={(e) =>
                onChange({
                  category: (e.currentTarget.value || null) as TripFilterValues['category'],
                })
              }
              data={[{ value: '', label: 'Mọi loại xe' }, ...options(VEHICLE_CATEGORIES)]}
            />
            <NativeSelect
              label="Giờ đi"
              value={values.time ?? ''}
              onChange={(e) =>
                onChange({ time: (e.currentTarget.value || null) as TripFilterValues['time'] })
              }
              data={[{ value: '', label: 'Cả ngày' }, ...options(timeLabels)]}
            />
          </SimpleGrid>
          <PriceRange values={values} facets={facets} onChange={onChange} />
          {providers.length > 0 && (
            <Checkbox.Group
              label="Nhà xe"
              value={values.providers}
              onChange={(selected) => onChange({ providers: selected })}
            >
              <Group mt="xs">
                {providers.map((p) => (
                  <Checkbox
                    key={p.providerId}
                    value={p.providerId}
                    label={`${p.name} (${p.tripCount})`}
                  />
                ))}
              </Group>
            </Checkbox.Group>
          )}
        </Stack>
      </Card>
    </Stack>
  )
}

/** Applied when a field loses focus or on Enter, never on each key. */
function PriceRange({ values, facets, onChange }: Omit<Props, 'onClear'>) {
  const applied = writeFilters(new URLSearchParams(), values).toString()
  const [seen, setSeen] = useState(applied)
  const [min, setMin] = useState<number | string>(values.priceMin ?? '')
  const [max, setMax] = useState<number | string>(values.priceMax ?? '')
  if (seen !== applied) {
    // The filters changed (also by "Xoá bộ lọc" or Back): show what is really applied.
    setSeen(applied)
    setMin(values.priceMin ?? '')
    setMax(values.priceMax ?? '')
  }
  const reversed = min !== '' && max !== '' && Number(min) > Number(max)

  function apply() {
    const next = {
      priceMin: min === '' ? null : Number(min),
      priceMax: max === '' ? null : Number(max),
    }
    if (reversed || (next.priceMin === values.priceMin && next.priceMax === values.priceMax)) return
    onChange(next)
  }

  const shared = {
    min: 0,
    max: 1_000_000_000,
    step: 10_000,
    allowNegative: false,
    allowDecimal: false,
    thousandSeparator: '.',
    decimalSeparator: ',',
    suffix: ' ₫',
    onBlur: apply,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') apply()
    },
  }
  return (
    <div>
      <SimpleGrid cols={2}>
        <NumberInput
          {...shared}
          label="Giá từ"
          placeholder={facets?.priceMin != null ? formatVnd(facets.priceMin) : undefined}
          value={min}
          error={reversed}
          onChange={setMin}
        />
        <NumberInput
          {...shared}
          label="Giá đến"
          placeholder={facets?.priceMax != null ? formatVnd(facets.priceMax) : undefined}
          value={max}
          error={reversed}
          onChange={setMax}
        />
      </SimpleGrid>
      {reversed && (
        <Text size="sm" c="red" role="alert">
          Giá từ không được lớn hơn giá đến.
        </Text>
      )}
    </div>
  )
}
