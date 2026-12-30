import { QRCode, VisuallyHidden } from '@mantine/core'
import { useId } from 'react'
import { formatTime, todayInVietnam } from '@/shared/lib/format'
import { travelDateLabel } from '@/shared/lib/travelDate'
import type { Booking, BookingItem } from '@/areas/customer/booking/order/types'
import { RouteLine } from '@/areas/customer/route/RouteLine'
import type { TripDetail } from '@/areas/customer/trips/types'
import classes from './ETicket.module.css'

type Props = {
  booking: Booking
  item: BookingItem
  /** Missing while the trip service cannot say. */
  trip?: TripDetail
  /** The passenger has arrived. */
  used?: boolean
}

/** The ticket of one passenger. Its code holds the ticket code only: whoever reads it learns no name. */
export function ETicket({ booking, item, trip, used }: Props) {
  const titleId = useId()
  const { bookingCode, pickup, dropoff } = booking
  const { ticketCode } = item
  return (
    <section className={classes.frame} aria-labelledby={titleId}>
      <div className={classes.ticket}>
        <div className={classes.head}>
          <h2 id={titleId} className={classes.title}>
            Ghế {item.seatCode}
          </h2>
          <span className={classes.kind}>
            <span>{item.seatClassName}</span>
            {used && <span className={classes.used}>Đã đi</span>}
          </span>
        </div>
        <div className={classes.stub}>
          {ticketCode && (
            <>
              <QRCode
                role="img"
                aria-label={`Mã QR của vé ${ticketCode}`}
                className={classes.qr}
                value={ticketCode}
                size={176}
                margin={4}
                errorCorrectionLevel="M"
              />
              <p className={classes.code}>
                Mã vé <strong>{ticketCode}</strong>
              </p>
            </>
          )}
        </div>
        <div className={classes.tear} aria-hidden />
        <div className={classes.trip}>
          <p className={classes.passenger}>{item.passengerName}</p>
          <div>
            <div className={classes.times}>
              <time dateTime={pickup.time}>{formatTime(pickup.time)}</time>{' '}
              <VisuallyHidden>đến</VisuallyHidden>
              <RouteLine className={classes.line} />{' '}
              <time dateTime={dropoff.time}>{formatTime(dropoff.time)}</time>
            </div>
            <div className={classes.stops}>
              <span>{pickup.name}</span> <VisuallyHidden>đến</VisuallyHidden>{' '}
              <span>{dropoff.name}</span>
            </div>
          </div>
          <dl className={classes.facts}>
            <Fact
              name="Ngày đón"
              value={travelDateLabel(todayInVietnam(new Date(pickup.time)))?.long}
            />
            <Fact name="Mã đơn" value={bookingCode} />
            <Fact name="Nhà xe" value={trip?.providerName} />
            <Fact name="Loại xe" value={trip?.vehicleTypeName} />
          </dl>
        </div>
      </div>
    </section>
  )
}

function Fact({ name, value }: { name: string; value?: string }) {
  if (!value) return null
  return (
    <div>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  )
}
