import { Button } from '@mantine/core'
import { Link } from 'react-router'
import { formatVnd } from '@/shared/lib/format'
import { seatsUrl } from '@/areas/customer/booking/bookingLinks'
import { Message } from '@/areas/customer/message/Message'
import classes from './BookingPanel.module.css'
import type { Booking } from './types'

/** The booking was not paid in time, or its money came too late. */
export function BookingEnded({ booking, title }: { booking: Booking; title: string }) {
  const { tripId, pickup, dropoff, refund } = booking
  const trip = new URLSearchParams({ origin: pickup.stopId, destination: dropoff.stopId })
  return (
    <div className={classes.panel}>
      <h2 className={classes.title}>{title}</h2>
      {refund ? (
        <Message tone="warning">
          Đơn không còn hiệu lực. {formatVnd(refund.amount)}{' '}
          {refund.status === 'SUCCEEDED' ? 'đã được hoàn 100%.' : 'đang được hoàn 100%.'}
        </Message>
      ) : (
        <p className={classes.hint}>
          Đơn chưa được thanh toán trong thời gian giữ chỗ, ghế đã mở lại cho khách khác.
        </p>
      )}
      <div className={classes.actions}>
        <Button component={Link} to={seatsUrl(tripId, `?${trip}`)}>
          Chọn lại ghế
        </Button>
      </div>
    </div>
  )
}
