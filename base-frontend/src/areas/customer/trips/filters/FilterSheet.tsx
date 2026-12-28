import { Button, Drawer } from '@mantine/core'
import { useReducedMotion } from '@mantine/hooks'
import type { ReactNode } from 'react'
import { filterCount, type TripFilterValues } from '@/areas/customer/trips/tripFilters'
import type { TripFacets } from '@/areas/customer/trips/types'
import classes from './FilterSheet.module.css'
import { categoryOptions, timeOptions } from './filterOptions'
import { OptionList } from './OptionList'
import { PriceRange } from './PriceRange'
import { ProviderOptions } from './ProviderOptions'

/** All filters in one sheet from the bottom of a phone. They apply at once; the last button only closes it. */
export function FilterSheet({
  opened,
  onClose,
  values,
  facets,
  total,
  loading,
  onChange,
  onClear,
}: {
  opened: boolean
  onClose: () => void
  values: TripFilterValues
  facets?: TripFacets
  total?: number
  loading: boolean
  onChange: (changes: Partial<TripFilterValues>) => void
  onClear: () => void
}) {
  const reducedMotion = useReducedMotion()
  const providers = facets?.providers ?? []
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="bottom"
      title="Bộ lọc"
      transitionProps={{
        transition: reducedMotion ? 'fade' : 'slide-up',
        duration: 240,
        exitDuration: 180,
        timingFunction: 'var(--tp-ease-drawer)',
      }}
      classNames={{
        content: classes.sheet,
        header: classes.header,
        title: classes.title,
        body: classes.body,
      }}
      closeButtonProps={{ 'aria-label': 'Đóng', size: 44, iconSize: 22 }}
      // On its way out it no longer catches taps meant for the page.
      styles={{ content: { pointerEvents: opened ? undefined : 'none' } }}
    >
      <div className={classes.filters}>
        <Section title="Loại xe">
          <OptionList
            chips
            label="Loại xe"
            options={categoryOptions}
            value={values.category}
            onSelect={(category) => onChange({ category })}
          />
        </Section>
        <Section title="Giờ đi">
          <OptionList
            chips
            label="Giờ đi"
            options={timeOptions}
            value={values.time}
            onSelect={(time) => onChange({ time })}
          />
        </Section>
        <PriceRange values={values} facets={facets} onChange={onChange} />
        {providers.length > 0 && (
          <Section title="Nhà xe">
            <ProviderOptions
              providers={providers}
              value={values.providers}
              onChange={(next) => onChange({ providers: next })}
            />
          </Section>
        )}
      </div>
      <div className={classes.actions}>
        {filterCount(values) > 0 && (
          <Button variant="default" onClick={onClear}>
            Xoá bộ lọc
          </Button>
        )}
        {/* Never disabled: leaving a price field starts a search in the middle of the tap on this button. */}
        <Button className={classes.done} onClick={onClose}>
          {loading || total === undefined ? 'Xem chuyến' : `Xem ${total} chuyến`}
        </Button>
      </div>
    </Drawer>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className={classes.sectionTitle}>{title}</h3>
      {children}
    </div>
  )
}
