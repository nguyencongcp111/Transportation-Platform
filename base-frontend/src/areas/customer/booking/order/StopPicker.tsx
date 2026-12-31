import { useId } from 'react'
import { formatTime } from '@/shared/lib/format'
import type { StopPoint } from '@/areas/customer/trips/types'
import classes from './StopPicker.module.css'

/** One stop out of the trip's own, with the time the bus is there. */
export function StopPicker({
  label,
  stops,
  value,
  onChange,
}: {
  label: string
  stops: StopPoint[]
  value: string
  onChange: (stopId: string) => void
}) {
  const name = useId()
  return (
    <fieldset className={classes.picker}>
      <legend className={classes.legend}>{label}</legend>
      <div className={classes.stops}>
        {stops.map((stop) => (
          <label key={stop.stopId} className={classes.stop}>
            <input
              type="radio"
              name={name}
              value={stop.stopId}
              checked={stop.stopId === value}
              onChange={() => onChange(stop.stopId)}
            />
            <time dateTime={stop.time}>{formatTime(stop.time)}</time> <span>{stop.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
