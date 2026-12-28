import { IconCalendar } from '@tabler/icons-react'
import { useId } from 'react'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { DatePopup } from './DatePopup'
import classes from './SearchForm.module.css'

/** The travel date in the search form: looks like the other fields, opens the calendar. */
export function TravelDateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string
  value: string
  onChange: (date: string) => void
  error?: string
}) {
  const id = useId()
  return (
    <div>
      <span id={`${id}-label`} className={classes.label}>
        {label}
      </span>
      <DatePopup
        value={value}
        onChange={onChange}
        trigger={(props) => (
          <button
            {...props}
            type="button"
            className={classes.control}
            data-error={!!error || undefined}
            aria-labelledby={`${id}-label ${id}-value`}
            aria-describedby={error ? `${id}-error` : undefined}
          >
            <span id={`${id}-value`}>{travelDateLabel(value)?.numeric ?? 'Chọn ngày'}</span>
            <IconCalendar size={20} stroke={1.6} aria-hidden />
          </button>
        )}
      />
      {error && (
        <span id={`${id}-error`} className={classes.error}>
          {error}
        </span>
      )}
    </div>
  )
}
