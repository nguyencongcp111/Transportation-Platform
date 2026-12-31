import { Button } from '@mantine/core'
import { IconCheck } from '@tabler/icons-react'
import { Link } from 'react-router'
import { formatTime, formatVnd, todayInVietnam } from '@/shared/lib/format'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { ticketUrl } from '@/areas/customer/booking/bookingLinks'
import { Message } from '@/areas/customer/message/Message'
import classes from './BookingPanel.module.css'
import { STAGE_TITLE } from './bookingStage'
import type { Booking } from './types'

/** The booking is paid: what the customer needs on the day. */
export function BookingConfirmed({ booking }: { booking: Booking }) {
  const { bookingId, bookingCode, pickup, refund } = booking
  const day = travelDateLabel(todayInVietnam(new Date(pickup.time)))
  return (
    <div className={classes.panel}>
      <span className={classes.done} aria-hidden>
        <IconCheck size={32} stroke={2} />
      </span>
      <h2 className={classes.title}>{STAGE_TITLE.confirmed}</h2>
      <p className={classes.hint}>Mỗi khách dùng mã vé của mình khi lên xe.</p>
      {refund && (
        <Message tone="warning">
          Bạn đã trả thừa. {formatVnd(refund.amount)}{' '}
          {refund.status === 'SUCCEEDED' ? 'đã được hoàn.' : 'đang được hoàn.'}
        </Message>
      )}
      <dl className={classes.numbers}>
        <div>
          <dt>Mã đơn</dt>
          <dd>{bookingCode}</dd>
        </div>
        <div>
          <dt>Giờ đón</dt>
          <dd>
            {formatTime(pickup.time)}, {day?.long}
          </dd>
        </div>
        <div className={classes.wide}>
          <dt>Điểm đón</dt>
          <dd>{pickup.name}</dd>
        </div>
      </dl>
      <div className={classes.actions}>
        <Button component={Link} to={ticketUrl(bookingId)}>
          Xem vé điện tử
        </Button>
        <Button component={Link} to="/" variant="default">
          Về trang chủ
        </Button>
      </div>
    </div>
  )
}
