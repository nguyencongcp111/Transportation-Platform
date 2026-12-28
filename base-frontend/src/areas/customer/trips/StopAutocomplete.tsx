import { Select, Stack, Text } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useMemo, useState } from 'react'
import { placeOf } from '@/shared/lib/address'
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
  const { data = [], isFetching, isError, isPaused } = useStopSuggestions(query, originStopId)
  const typed = value && search === value.name ? '' : search

  // Shown while there is no suggestion. "Nothing matches" only once the server said so about this text.
  const nothing =
    typed.trim().length < 2 && !originStopId
      ? 'Gõ ít nhất 2 ký tự để tìm điểm.'
      : typed.trim() !== query.trim() || isFetching
        ? 'Đang tìm…'
        : isError || isPaused // paused: the browser is offline
          ? 'Chưa tải được gợi ý, vui lòng gõ lại.'
          : 'Không có điểm phù hợp'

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
      // Opens on click or typing, not when a form just gave the field the focus.
      openOnFocus={false}
      clearable
      clearSectionMode="clear"
      value={value?.stopId ?? null}
      searchValue={search}
      onSearchChange={setSearch}
      data={options.map((s) => ({ value: s.stopId, label: s.name }))}
      renderOption={({ option }) => {
        const stop = options.find((s) => s.stopId === option.value)
        const place = stop ? placeOf(stop) : ''
        return (
          <Stack gap={0}>
            <Text fz={16}>{option.label}</Text>
            {place && (
              <Text fz={14} c="dimmed">
                {place}
              </Text>
            )}
          </Stack>
        )
      }}
      // The server already filtered by the typed text.
      filter={({ options: items }) => items}
      nothingFoundMessage={nothing}
      // Typing opens the list; an arrow would promise a full list to scroll through.
      rightSection={value ? undefined : <span />}
      onChange={(id) => onChange(options.find((s) => s.stopId === id) ?? null)}
      error={error}
    />
  )
}
