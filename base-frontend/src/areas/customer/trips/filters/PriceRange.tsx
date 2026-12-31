import { NumberInput, SimpleGrid, Text } from '@mantine/core'
import { useState, type KeyboardEvent } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { writeFilters, type TripFilterValues } from '@/areas/customer/trips/tripFilters'
import type { TripFacets } from '@/areas/customer/trips/types'

/** Applied when a field loses focus or on Enter, never on each key. */
export function PriceRange({
  values,
  facets,
  onChange,
  onEnter,
}: {
  values: TripFilterValues
  facets?: TripFacets
  onChange: (changes: Partial<TripFilterValues>) => void
  /** Enter in a field, with a range that makes sense. */
  onEnter?: () => void
}) {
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
    hideControls: true,
    onBlur: apply,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return
      // The same key press would go on to click the button that gets the focus when the panel closes.
      e.preventDefault()
      apply()
      if (!reversed) onEnter?.()
    },
  }
  return (
    <div>
      <SimpleGrid cols={2} spacing="sm">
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
        <Text size="sm" c="var(--tp-c-error)" mt={6} role="alert">
          Giá từ không được lớn hơn giá đến.
        </Text>
      )}
    </div>
  )
}
