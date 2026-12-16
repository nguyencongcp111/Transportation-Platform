import { Select } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useMemo, useState } from 'react'
import { useStopSuggestions } from './api'
import type { StopSuggestion } from './types'

type Props = {
  label: string
  value: StopSuggestion | null
  onChange(stop: StopSuggestion | null): void
  /** For the destination: only stops reachable from this origin are suggested. */
  originStopId?: string
  error?: string
}

/** Stop picker with server-side suggestions while typing (accent-insensitive on the server). */
export function StopAutocomplete({ label, value, onChange, originStopId, error }: Props) {
  const [search, setSearch] = useState('')
  const [debounced] = useDebouncedValue(search, 250)
  const query = value && search === value.name ? '' : debounced
  const { data = [], isFetching } = useStopSuggestions(query, originStopId)

  const options = useMemo(() => {
    const byId = new Map(data.map((s) => [s.stopId, s]))
    if (value) byId.set(value.stopId, value)
    return [...byId.values()]
  }, [data, value])

  return (
    <Select
      label={label}
      placeholder="Nhập tên bến xe, điểm đón"
      searchable
      clearable
      value={value?.stopId ?? null}
      searchValue={search}
      onSearchChange={setSearch}
      data={options.map((s) => ({ value: s.stopId, label: s.name }))}
      // The server already filtered by the typed text.
      filter={({ options: items }) => items}
      nothingFoundMessage={isFetching ? 'Đang tìm…' : 'Không có điểm phù hợp'}
      onChange={(id) => onChange(options.find((s) => s.stopId === id) ?? null)}
      error={error}
    />
  )
}
