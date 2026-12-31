import { useEffect, useRef } from 'react'
import { formatTime, formatVnd } from '@/shared/lib/format'
import type { HeldSeat } from '@/areas/customer/booking/types'
import type { StopPoint } from '@/areas/customer/trips/types'
import classes from './BookingReview.module.css'
import form from './DetailsForm.module.css'
import { formatPhone, type PassengerInput } from './passengerRules'

/** Everything the booking will hold, for a last look before it is made. */
export function BookingReview({
  pickup,
  dropoff,
  passengers,
}: {
  pickup?: StopPoint
  dropoff?: StopPoint
  passengers: { seat: HeldSeat; input: PassengerInput }[]
}) {
  // The form is gone from under the customer's focus: go on from the top of what replaced it.
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  return (
    <>
      <h2 ref={title} tabIndex={-1} className={`${form.title} ${classes.title}`}>
        Xem lại đơn
      </h2>
      <section aria-labelledby="journey">
        <h3 id="journey" className={classes.subtitle}>
          Hành trình
        </h3>
        <dl className={classes.rows}>
          {pickup && <Stop label="Điểm đón" stop={pickup} />}
          {dropoff && <Stop label="Điểm trả" stop={dropoff} />}
        </dl>
      </section>
      <section aria-labelledby="who">
        <h3 id="who" className={classes.subtitle}>
          Hành khách
        </h3>
        <ul className={classes.rows}>
          {passengers.map(({ seat, input }) => (
            <li key={seat.tripSeatId} className={classes.row}>
              <strong className={classes.seat}>{seat.seatCode}</strong>
              <div className={classes.who}>
                <p>{input.fullName.trim()}</p>
                <p className={classes.muted}>
                  {input.phone.trim() ? formatPhone(input.phone) : 'Không có số điện thoại'}
                </p>
              </div>
              <span className={classes.price}>{formatVnd(seat.price)}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className={classes.muted}>
        Bấm “Xác nhận và thanh toán” là tạo đơn. Sau đó không đổi được ghế và thông tin của đơn này.
      </p>
    </>
  )
}

const Stop = ({ label, stop }: { label: string; stop: StopPoint }) => (
  <div className={classes.row}>
    <dt className={classes.muted}>{label}</dt>
    <dd>
      <time dateTime={stop.time}>{formatTime(stop.time)}</time> <span>{stop.name}</span>
    </dd>
  </div>
)
