import { Button } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError } from '@/shared/api/ApiError'
import type { AuthUser } from '@/shared/auth'
import { bookingUrl, seatsUrl } from '@/areas/customer/booking/bookingLinks'
import { BookingHeader } from '@/areas/customer/booking/BookingHeader'
import { SeatSelectionBar } from '@/areas/customer/booking/SeatSelectionBar'
import { TicketCard } from '@/areas/customer/booking/TicketCard'
import { HELD_NOTE } from '@/areas/customer/booking/ticketState'
import layout from '@/areas/customer/booking/TripSeatSection.module.css'
import type { SeatHold } from '@/areas/customer/booking/types'
import { Message } from '@/areas/customer/message/Message'
import type { TripDetail } from '@/areas/customer/trips/types'
import type { useCreateBooking } from './api'
import { bookingErrorMessage, pendingBookingFrom } from './bookingErrors'
import { BookingReview } from './BookingReview'
import classes from './DetailsForm.module.css'
import { clearDraft, draftFor, readDraft, saveDraft, type Draft } from './draft'
import { PassengerFields } from './PassengerFields'
import { cleanPhone, passengerErrors, stopChoices, type PassengerInput } from './passengerRules'
import { StopPicker } from './StopPicker'

const NOBODY: PassengerInput = { fullName: '', phone: '' }
/** Navigation state of the last look, so the browser's Back returns to the form. */
const REVIEW = { review: true }
const isReview = (state: unknown) => (state as Partial<typeof REVIEW> | null)?.review === true

/** Durable answers of the server that this hold can no longer become a booking. */
const HOLD_IS_OVER = ['HOLD_EXPIRED', 'HOLD_NOT_FOUND']

type Props = {
  trip: TripDetail
  hold: SeatHold
  user: AuthUser
  searched: { origin: string; destination: string; passengers: number | null }
  /** To pay. */
  secondsLeft: number
  creating: ReturnType<typeof useCreateBooking>
  onHoldEnded: () => void
}

export function DetailsForm(props: Props) {
  const { trip, hold, user, searched, secondsLeft, creating, onHoldEnded } = props
  const navigate = useNavigate()
  const { pathname, search, state } = useLocation()
  const draftId = `${user.id}:${trip.tripId}`
  const [draft, setDraft] = useState(() =>
    draftFor(
      readDraft(draftId),
      {
        holdId: hold.holdId,
        seatIds: hold.seats.map((s) => s.tripSeatId),
        pickupStopId: searched.origin,
        dropoffStopId: searched.destination,
      },
      user,
    ),
  )
  const [tried, setTried] = useState(false)

  const stops = stopChoices(trip, draft.pickupStopId, draft.dropoffStopId)
  const pickup = stops.pickups.find((s) => s.stopId === stops.pickupStopId)
  const dropoff = stops.dropoffs.find((s) => s.stopId === stops.dropoffStopId)
  const passengers = hold.seats.map((seat, i) => {
    const input = draft.passengers[seat.tripSeatId] ?? NOBODY
    // The provider calls the first passenger, so that number is needed.
    const phoneRequired = i === 0
    return { seat, input, phoneRequired, errors: passengerErrors(input, { phoneRequired }) }
  })
  const complete = passengers.every(({ errors }) => !errors.fullName && !errors.phone)
  const reviewing = isReview(state) && complete

  /** The ticket and the header follow the stops the customer picks. */
  const journey =
    pickup && dropoff
      ? {
          ...trip,
          origin: pickup,
          destination: dropoff,
          departureTime: pickup.time,
          arrivalTime: dropoff.time,
          durationMinutes: Math.round(
            (Date.parse(dropoff.time) - Date.parse(pickup.time)) / 60_000,
          ),
        }
      : trip

  function change(patch: Partial<Draft>) {
    const next = { ...draft, ...patch }
    setDraft(next)
    saveDraft(draftId, next)
  }

  function review(form: HTMLFormElement) {
    setTried(true)
    const wrong = passengers.find(({ errors }) => errors.fullName ?? errors.phone)
    if (wrong) {
      const field = wrong.errors.fullName ? 'fullName' : 'phone'
      form.querySelector<HTMLElement>(`[name="${field}-${wrong.seat.tripSeatId}"]`)?.focus()
      return
    }
    saveDraft(draftId, draft)
    void navigate(pathname + search, { state: REVIEW })
  }

  function openBooking(bookingId: string) {
    clearDraft(draftId)
    void navigate(bookingUrl(bookingId), { replace: true })
  }

  function create() {
    if (creating.isPending) return
    const input = {
      holdId: hold.holdId,
      pickupStopId: stops.pickupStopId,
      dropoffStopId: stops.dropoffStopId,
      passengers: passengers.map(({ seat, input }) => ({
        tripSeatId: seat.tripSeatId,
        fullName: input.fullName.trim(),
        phone: cleanPhone(input.phone) || null,
      })),
    }
    creating.mutate(
      { key: draft.key, input },
      {
        onSuccess: ({ bookingId }) => openBooking(bookingId),
        onError: (error) => {
          const bookingId = pendingBookingFrom(error)
          if (bookingId) openBooking(bookingId)
          else if (error instanceof ApiError && HOLD_IS_OVER.includes(error.code ?? '')) {
            onHoldEnded()
          }
        },
      },
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (reviewing) create()
    else review(event.currentTarget)
  }

  return (
    <form className={classes.page} noValidate onSubmit={handleSubmit}>
      <BookingHeader
        trip={journey}
        step={2}
        back={{ to: seatsUrl(trip.tripId, search), label: 'Chọn ghế' }}
      />
      <div className={layout.columns} data-holding>
        {reviewing ? (
          <div className={classes.body}>
            {creating.isError && (
              <Message tone="error">
                Chưa tạo được đơn. {bookingErrorMessage(creating.error)}
              </Message>
            )}
            <BookingReview pickup={pickup} dropoff={dropoff} passengers={passengers} />
          </div>
        ) : (
          <div className={classes.body}>
            <section aria-labelledby="stops" className={classes.section}>
              <h2 id="stops" className={classes.title}>
                Điểm đón và điểm trả
              </h2>
              <div className={classes.pair}>
                <StopPicker
                  label="Điểm đón"
                  stops={stops.pickups}
                  value={stops.pickupStopId}
                  onChange={(pickupStopId) => change({ pickupStopId })}
                />
                <StopPicker
                  label="Điểm trả"
                  stops={stops.dropoffs}
                  value={stops.dropoffStopId}
                  onChange={(dropoffStopId) => change({ dropoffStopId })}
                />
              </div>
            </section>
            <section aria-labelledby="passengers" className={classes.section}>
              <div>
                <h2 id="passengers" className={classes.title}>
                  Hành khách
                </h2>
                <p className={classes.hint}>
                  Điền tên người ngồi ghế đó. Nhà xe gọi số của khách đầu tiên khi cần.
                </p>
              </div>
              {passengers.map(({ seat, input, phoneRequired, errors }, i) => (
                <PassengerFields
                  key={seat.tripSeatId}
                  seat={seat}
                  value={input}
                  errors={tried ? errors : {}}
                  phoneRequired={phoneRequired}
                  // The browser knows the customer, not who travels along.
                  autoFill={i === 0}
                  onChange={(value) =>
                    change({ passengers: { ...draft.passengers, [seat.tripSeatId]: value } })
                  }
                />
              ))}
            </section>
          </div>
        )}
        <div className={layout.ticket} data-reviewing={reviewing || undefined}>
          <TicketCard trip={journey} status="Đang giữ" note={HELD_NOTE} seats={hold.seats} />
        </div>
      </div>
      <SeatSelectionBar
        seats={hold.seats}
        selected={hold.seats.map((s) => s.tripSeatId)}
        passengers={searched.passengers}
        secondsLeft={secondsLeft}
        clockLabel="Thanh toán trong"
        next={
          reviewing
            ? { label: 'Xác nhận và thanh toán', loading: creating.isPending }
            : { label: 'Xem lại đơn' }
        }
        secondary={
          reviewing && (
            <Button
              variant="default"
              disabled={creating.isPending}
              onClick={() => void navigate(-1)}
            >
              Sửa
            </Button>
          )
        }
      />
    </form>
  )
}
