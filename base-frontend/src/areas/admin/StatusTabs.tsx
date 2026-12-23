import { SegmentedControl } from '@mantine/core'

/** Switches a review list between statuses. */
export function StatusTabs<T extends string>({
  statuses,
  labels,
  value,
  onChange,
}: {
  statuses: readonly T[]
  labels: Record<T, string>
  value: T
  onChange: (status: T) => void
}) {
  return (
    <SegmentedControl
      value={value}
      onChange={(next) => onChange(next as T)}
      data={statuses.map((status) => ({ value: status, label: labels[status] }))}
      bg="var(--tp-panel)"
      w={{ base: '100%', xs: 440 }}
      styles={{ indicator: { background: 'var(--mantine-color-brand-light)', boxShadow: 'none' } }}
    />
  )
}
