import { Button } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { RouteLine } from '@/areas/customer/route/RouteLine'
import { todayInVietnam } from '@/shared/lib/format'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { PassengerStepper } from './PassengerStepper'
import classes from './SearchForm.module.css'
import type { SearchFormInitial } from './searchParams'
import { StopAutocomplete } from './StopAutocomplete'
import { TravelDateField } from './TravelDateField'
import type { StopSuggestion } from './types'

type Errors = { origin?: string; destination?: string; date?: string }

export function SearchForm({
  initial = {},
  onSubmitted,
}: {
  initial?: SearchFormInitial
  /** After a valid search was sent, also when it is the same as the one on screen. */
  onSubmitted?: () => void
}) {
  const navigate = useNavigate()
  const today = todayInVietnam()
  const [origin, setOrigin] = useState<StopSuggestion | null>(initial.origin ?? null)
  const [destination, setDestination] = useState<StopSuggestion | null>(initial.destination ?? null)
  const [date, setDate] = useState(() =>
    initial.date && travelDateLabel(initial.date) && initial.date >= today ? initial.date : today,
  )
  const [passengers, setPassengers] = useState(initial.passengers ?? 1)
  const [errors, setErrors] = useState<Errors>({})

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: Errors = {}
    if (!origin) next.origin = 'Vui lòng chọn điểm đi.'
    if (!destination) next.destination = 'Vui lòng chọn điểm đến.'
    if (origin && destination && origin.stopId === destination.stopId) {
      next.destination = 'Điểm đi và điểm đến phải khác nhau.'
    }
    // The page was left open past midnight.
    if (date < today) next.date = 'Ngày đi không được ở quá khứ.'
    setErrors(next)
    if (Object.keys(next).length > 0 || !origin || !destination) return

    const params = new URLSearchParams({
      origin: origin.stopId,
      destination: destination.stopId,
      date,
      passengers: String(passengers),
      originName: origin.name,
      destinationName: destination.name,
    })
    navigate(`/search?${params}`)
    onSubmitted?.()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={classes.form}>
      <div className={classes.stop}>
        <StopAutocomplete
          label="Điểm đi"
          value={origin}
          onChange={setOrigin}
          error={errors.origin}
        />
      </div>
      <RouteLine className={classes.line} />
      <div className={classes.stop}>
        <StopAutocomplete
          label="Điểm đến"
          value={destination}
          onChange={setDestination}
          originStopId={origin?.stopId}
          error={errors.destination}
        />
      </div>
      <TravelDateField label="Ngày đi" value={date} onChange={setDate} error={errors.date} />
      <PassengerStepper value={passengers} onChange={setPassengers} />
      <Button type="submit" className={classes.submit}>
        Tìm chuyến
      </Button>
    </form>
  )
}
