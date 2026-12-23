import { Button, NumberInput, SimpleGrid, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { todayInVietnam } from '@/shared/lib/format'
import type { SearchFormInitial } from './searchParams'
import { StopAutocomplete } from './StopAutocomplete'
import type { StopSuggestion } from './types'

const MAX_PASSENGERS = 5

type Errors = { origin?: string; destination?: string; date?: string; passengers?: string }

export function SearchForm({ initial = {} }: { initial?: SearchFormInitial }) {
  const navigate = useNavigate()
  const today = todayInVietnam()
  const [origin, setOrigin] = useState<StopSuggestion | null>(initial.origin ?? null)
  const [destination, setDestination] = useState<StopSuggestion | null>(initial.destination ?? null)
  const [date, setDate] = useState(initial.date && initial.date >= today ? initial.date : today)
  const [passengers, setPassengers] = useState<number | string>(initial.passengers ?? 1)
  const [errors, setErrors] = useState<Errors>({})

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: Errors = {}
    if (!origin) next.origin = 'Vui lòng chọn điểm đi.'
    if (!destination) next.destination = 'Vui lòng chọn điểm đến.'
    if (origin && destination && origin.stopId === destination.stopId) {
      next.destination = 'Điểm đi và điểm đến phải khác nhau.'
    }
    if (!date || date < today) next.date = 'Ngày đi không được ở quá khứ.'
    const count = Number(passengers)
    if (!Number.isInteger(count) || count < 1 || count > MAX_PASSENGERS) {
      next.passengers = `Số khách từ 1 đến ${MAX_PASSENGERS}.`
    }
    setErrors(next)
    if (Object.keys(next).length > 0 || !origin || !destination) return

    const params = new URLSearchParams({
      origin: origin.stopId,
      destination: destination.stopId,
      date,
      passengers: String(count),
      originName: origin.name,
      destinationName: destination.name,
    })
    navigate(`/search?${params}`)
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <StopAutocomplete
            label="Điểm đi"
            value={origin}
            onChange={setOrigin}
            error={errors.origin}
          />
          <StopAutocomplete
            label="Điểm đến"
            value={destination}
            onChange={setDestination}
            originStopId={origin?.stopId}
            error={errors.destination}
          />
          <TextInput
            label="Ngày đi"
            type="date"
            min={today}
            value={date}
            error={errors.date}
            onChange={(e) => setDate(e.currentTarget.value)}
          />
          <NumberInput
            label="Số khách"
            min={1}
            max={MAX_PASSENGERS}
            allowDecimal={false}
            value={passengers}
            error={errors.passengers}
            onChange={setPassengers}
          />
        </SimpleGrid>
        <Button type="submit">Tìm chuyến</Button>
      </Stack>
    </form>
  )
}
