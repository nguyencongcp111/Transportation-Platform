import { Checkbox } from '@mantine/core'
import type { TripFacets } from '@/areas/customer/trips/types'
import classes from './FilterBar.module.css'

export function ProviderOptions({
  providers,
  value,
  onChange,
}: {
  providers: TripFacets['providers']
  value: string[]
  onChange: (providers: string[]) => void
}) {
  return (
    <Checkbox.Group aria-label="Nhà xe" value={value} onChange={onChange}>
      <div className={classes.providers}>
        {providers.map((p) => (
          <Checkbox
            key={p.providerId}
            value={p.providerId}
            label={`${p.name} (${p.tripCount})`}
            classNames={{ body: classes.providerBody, labelWrapper: classes.providerLabel }}
          />
        ))}
      </div>
    </Checkbox.Group>
  )
}
