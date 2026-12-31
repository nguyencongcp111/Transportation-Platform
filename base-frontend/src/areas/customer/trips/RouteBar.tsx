import { Button, CloseButton, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { usePhone } from '@/shared/lib/usePhone'
import { RouteName } from '@/areas/customer/route/RouteLine'
import { DepartureDatePicker } from './DepartureDatePicker'
import classes from './RouteBar.module.css'
import { SearchForm } from './SearchForm'
import { initialFromParams, passengersFrom } from './searchParams'

/**
 * What the results are for: the route (the page's title), the day and the passengers. "Sửa" turns it into
 * the search form without leaving the page.
 */
export function RouteBar({
  params,
  onDateChange,
  focusDate,
}: {
  params: URLSearchParams
  onDateChange: (date: string) => void
  /** The day was just changed here and the results replaced: the date button gets the focus back. */
  focusDate: boolean
}) {
  const [editing, setEditing] = useState(false)
  const barRef = useRef<HTMLElement>(null)
  const editRef = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  const passengers = passengersFrom(params)
  const phone = usePhone()
  const route = (
    <RouteName
      from={params.get('originName') ?? 'Điểm đi'}
      to={params.get('destinationName') ?? 'Điểm đến'}
    />
  )

  // What was clicked is gone after switching: the focus moves on to the form, or back to "Sửa".
  useEffect(() => {
    if (editing) barRef.current?.querySelector('input')?.focus()
    else if (wasEditing.current) editRef.current?.focus()
    wasEditing.current = editing
  }, [editing])

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !editing) return
    // The first Esc belongs to an open list or calendar.
    if (barRef.current?.querySelector('[aria-expanded="true"]')) return
    setEditing(false)
  }

  return (
    <section
      ref={barRef}
      className={classes.bar}
      data-editing={editing || undefined}
      aria-label="Điều kiện tìm"
      onKeyDown={handleKeyDown}
    >
      {editing ? (
        <>
          <VisuallyHidden>
            <h1>{route}</h1>
          </VisuallyHidden>
          <div className={classes.formHead}>
            <h2 className={classes.formTitle}>Đổi điều kiện tìm</h2>
            <CloseButton
              size={44}
              iconSize={22}
              aria-label="Đóng"
              onClick={() => setEditing(false)}
            />
          </div>
          <SearchForm initial={initialFromParams(params)} onSubmitted={() => setEditing(false)} />
        </>
      ) : (
        <>
          <h1 className={classes.route}>{route}</h1>
          <div className={classes.conditions}>
            <DepartureDatePicker
              value={params.get('date') ?? ''}
              onChange={onDateChange}
              autoFocus={focusDate}
            />
            {passengers && <span className={classes.passengers}>{passengers} khách</span>}
            <Button
              ref={editRef}
              variant={phone ? 'transparent' : 'default'}
              className={classes.edit}
              onClick={() => setEditing(true)}
            >
              Sửa
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
