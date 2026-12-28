import { Button } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { usePhone } from '@/shared/lib/usePhone'
import {
  filterCount,
  TIME_WINDOWS,
  TRIP_SORTS,
  VEHICLE_CATEGORIES,
  type TripFilterValues,
} from '@/areas/customer/trips/tripFilters'
import type { TripFacets } from '@/areas/customer/trips/types'
import classes from './FilterBar.module.css'
import { priceLabel } from './filterLabels'
import { categoryOptions, sortOptions, timeOptions } from './filterOptions'
import { FilterPill } from './FilterPill'
import { FilterSheet } from './FilterSheet'
import { OptionList } from './OptionList'
import { PriceRange } from './PriceRange'
import { ProviderOptions } from './ProviderOptions'

type Props = {
  values: TripFilterValues
  /** Missing while the first search is loading. */
  facets?: TripFacets
  /** How many trips match. */
  total?: number
  /** The answer to the chosen filters is on its way: `total` is still the previous one. */
  loading: boolean
  onChange: (changes: Partial<TripFilterValues>) => void
  onClear: () => void
}

/** Sorting and filters as a row of pills; a phone keeps the sorting and puts the filters in a sheet. */
export function FilterBar({ values, facets, total, loading, onChange, onClear }: Props) {
  const phone = usePhone()
  const count = filterCount(values)
  const sort = TRIP_SORTS[values.sort]

  return (
    <section className={classes.bar} aria-label="Sắp xếp và lọc">
      <FilterPill name={`Sắp xếp: ${sort}`} label={phone ? sort : `Sắp xếp: ${sort}`}>
        {(close) => (
          <OptionList
            label="Sắp xếp"
            options={sortOptions}
            value={values.sort}
            onSelect={(next) => {
              close()
              if (next && next !== values.sort) onChange({ sort: next })
            }}
          />
        )}
      </FilterPill>
      {phone ? (
        <SheetButton
          {...{ values, facets, total, loading, onChange, onClear }}
          label={count > 0 ? `Bộ lọc (${count})` : 'Bộ lọc'}
        />
      ) : (
        <>
          <span className={classes.divider} aria-hidden />
          <Pills {...{ values, facets, loading, onChange }} />
          {count > 0 && (
            <Button variant="subtle" className={classes.clear} onClick={onClear}>
              Xoá bộ lọc
            </Button>
          )}
        </>
      )}
      <p className={classes.total} aria-live="polite">
        {loading
          ? phone
            ? 'Đang tìm…'
            : 'Đang tìm chuyến…'
          : total !== undefined && `${total} chuyến`}
      </p>
    </section>
  )
}

function Pills({
  values,
  facets,
  loading,
  onChange,
}: Pick<Props, 'values' | 'facets' | 'loading' | 'onChange'>) {
  const providers = facets?.providers ?? []
  const category = values.category && VEHICLE_CATEGORIES[values.category]
  const time = values.time && TIME_WINDOWS[values.time].short
  const priced = values.priceMin !== null || values.priceMax !== null
  const price = priceLabel(values.priceMin, values.priceMax)
  const chosen = values.providers.length

  return (
    <>
      <FilterPill
        name={category ? `Loại xe: ${category}` : 'Loại xe'}
        label={category ?? 'Loại xe'}
        active={category !== null}
      >
        {(close) => (
          <OptionList
            label="Loại xe"
            options={categoryOptions}
            value={values.category}
            onSelect={(next) => {
              close()
              if (next !== values.category) onChange({ category: next })
            }}
          />
        )}
      </FilterPill>
      <FilterPill
        name={time ? `Giờ đi: ${time}` : 'Giờ đi'}
        label={time ?? 'Giờ đi'}
        active={time !== null}
      >
        {(close) => (
          <OptionList
            label="Giờ đi"
            options={timeOptions}
            value={values.time}
            onSelect={(next) => {
              close()
              if (next !== values.time) onChange({ time: next })
            }}
          />
        )}
      </FilterPill>
      <FilterPill name={priced ? `Giá: ${price}` : 'Giá'} label={price} active={priced}>
        {(close) => (
          <div className={classes.price}>
            <PriceRange values={values} facets={facets} onChange={onChange} onEnter={close} />
          </div>
        )}
      </FilterPill>
      {/* There from the start: appearing with the answer, it would push the row around. */}
      {(!facets || providers.length > 0 || chosen > 0) && (
        <FilterPill name={chosen > 0 ? `Nhà xe (${chosen})` : 'Nhà xe'} active={chosen > 0}>
          {() =>
            facets ? (
              <ProviderOptions
                providers={providers}
                value={values.providers}
                onChange={(next) => onChange({ providers: next })}
              />
            ) : (
              <p className={classes.waiting}>
                {loading ? 'Đang tìm nhà xe…' : 'Chưa tải được danh sách nhà xe.'}
              </p>
            )
          }
        </FilterPill>
      )}
    </>
  )
}

function SheetButton({ label, ...filters }: Props & { label: string }) {
  const [opened, { open, close }] = useDisclosure()
  return (
    <>
      <button
        type="button"
        className={classes.pill}
        data-active={filterCount(filters.values) > 0 || undefined}
        aria-haspopup="dialog"
        aria-expanded={opened}
        onClick={open}
      >
        {label}
      </button>
      <FilterSheet opened={opened} onClose={close} {...filters} />
    </>
  )
}
