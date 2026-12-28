import { ActionIcon, Group, Text } from '@mantine/core'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { isoDate, monthGrid, shiftMonth } from '@/shared/lib/calendar'
import classes from './MonthCalendar.module.css'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** A link can carry no date, or one typed by hand: only a real "YYYY-MM-DD" counts. */
const isDate = (date: string) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)

const parse = (date: string) => {
  const [year, month] = date.split('-').map(Number)
  return { year, month }
}

/**
 * One month at a time, Monday first. The chosen day is a red circle; days before `min` are faded and cannot
 * be chosen, and so is going back past the month of `min`. Dates are "YYYY-MM-DD".
 */
export function MonthCalendar({
  value,
  min,
  onChange,
}: {
  value: string
  min: string
  onChange: (date: string) => void
}) {
  // An invalid value opens at the month of `min` with no day marked.
  const [view, setView] = useState(() => parse(isDate(value) ? value : min))
  const first = parse(min)
  const atFirstMonth = view.year * 12 + view.month <= first.year * 12 + first.month

  return (
    <div className={classes.calendar}>
      <Group justify="space-between" wrap="nowrap" mb={8}>
        <ActionIcon
          variant="subtle"
          color="dark"
          radius="xl"
          aria-label="Tháng trước"
          disabled={atFirstMonth}
          onClick={() => setView(shiftMonth(view.year, view.month, -1))}
        >
          <IconChevronLeft size={18} stroke={2} />
        </ActionIcon>
        <Text fw={700} fz={15}>
          Tháng {view.month}, {view.year}
        </Text>
        <ActionIcon
          variant="subtle"
          color="dark"
          radius="xl"
          aria-label="Tháng sau"
          onClick={() => setView(shiftMonth(view.year, view.month, 1))}
        >
          <IconChevronRight size={18} stroke={2} />
        </ActionIcon>
      </Group>
      <div className={classes.grid}>
        {WEEKDAYS.map((name) => (
          <span key={name} className={classes.weekday}>
            {name}
          </span>
        ))}
        {monthGrid(view.year, view.month)
          .flat()
          .map((day, i) => {
            if (day === null) return <span key={`empty-${i}`} />
            const date = isoDate(view.year, view.month, day)
            return (
              <button
                key={date}
                type="button"
                className={classes.day}
                aria-label={`${day} tháng ${view.month} năm ${view.year}`}
                aria-pressed={date === value}
                disabled={date < min}
                onClick={() => onChange(date)}
              >
                {day}
              </button>
            )
          })}
      </div>
    </div>
  )
}
