import { Button, Skeleton, VisuallyHidden } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { Link } from 'react-router'
import { formatTime, formatVnd, todayInVietnam } from '@/shared/lib/format'
import { travelDateLabel } from '@/shared/lib/travelDate'
import { bookingUrl, ticketUrl } from '@/areas/customer/booking/bookingLinks'
import { RouteLine } from '@/areas/customer/route/RouteLine'
import classes from './BookingRow.module.css'
import type { BookingGroup, BookingSummary } from './types'

/** One booking in the customer's list. The whole row opens it: the ticket once paid, else the booking. */
export function BookingRow({ booking, group }: { booking: BookingSummary; group: BookingGroup }) {
  const { bookingId, bookingCode, status, pickup, dropoff, seatCodes, totalAmount, refund } =
    booking
  const paid = status === 'CONFIRMED'
  const { label, tone } = statusOf(booking, group)
  return (
    <Link to={paid ? ticketUrl(bookingId) : bookingUrl(bookingId)} className={classes.row}>
      <span className={classes.times}>
        <span className={classes.pair}>
          <time className={classes.time} dateTime={pickup.time}>
            {formatTime(pickup.time)}
          </time>{' '}
          <VisuallyHidden>đến</VisuallyHidden>
          <RouteLine className={classes.line} />{' '}
          <time className={classes.time} dateTime={dropoff.time}>
            {formatTime(dropoff.time)}
          </time>
        </span>{' '}
        <span className={classes.pair}>
          <span className={classes.small}>{pickup.name}</span> <VisuallyHidden>đến</VisuallyHidden>{' '}
          <span className={classes.small}>{dropoff.name}</span>
        </span>
      </span>{' '}
      <span className={classes.info}>
        <span className={classes.day}>
          {travelDateLabel(todayInVietnam(new Date(pickup.time)))?.long}
        </span>{' '}
        <span className={classes.details}>
          <span className={classes.small}>{seatsLabel(seatCodes)}</span>{' '}
          <span className={classes.small}>Đơn {bookingCode}</span>
        </span>
      </span>{' '}
      <span className={classes.money}>
        <span className={classes.status} data-tone={tone}>
          {label}
        </span>{' '}
        <span className={classes.total}>{formatVnd(totalAmount)}</span>{' '}
        {refund && (
          <span className={classes.refund} data-done={refund.status === 'SUCCEEDED' || undefined}>
            {refund.status === 'SUCCEEDED' ? 'Đã hoàn' : 'Đang hoàn'} {formatVnd(refund.amount)}
          </span>
        )}
      </span>{' '}
      {status === 'PENDING_PAYMENT' ? (
        // Only looks like a button: the row around it is the link.
        <Button component="span" className={classes.action}>
          Thanh toán tiếp
        </Button>
      ) : (
        <span className={`${classes.action} ${classes.open}`}>
          <span>{paid ? 'Xem vé' : 'Xem đơn'}</span>
          <IconChevronRight size={18} stroke={1.8} aria-hidden />
        </span>
      )}
    </Link>
  )
}

const seatsLabel = (codes: string[]) =>
  codes.length === 1 ? `Ghế ${codes[0]}` : `${codes.length} ghế: ${codes.join(', ')}`

function statusOf(
  { status }: BookingSummary,
  group: BookingGroup,
): { label: string; tone: 'waiting' | 'paid' | 'over' } {
  switch (status) {
    case 'PENDING_PAYMENT':
      return { label: 'Chờ thanh toán', tone: 'waiting' }
    case 'CONFIRMED':
      return group === 'PAST'
        ? { label: 'Đã đi', tone: 'over' }
        : { label: 'Đã thanh toán', tone: 'paid' }
    case 'EXPIRED':
      return { label: 'Hết hạn', tone: 'over' }
    case 'CANCELLED':
      return { label: 'Đã huỷ', tone: 'over' }
  }
}

/** The outline of a row, as tall as the real one. */
export function BookingRowSkeleton() {
  return (
    <div className={classes.row}>
      <div className={classes.times}>
        <Skeleton h={24} my={4} />
        <Skeleton h={14} my={4} />
      </div>
      <div className={classes.info}>
        <Skeleton className={classes.day} h={18} w={170} my={3} />
        <Skeleton className={classes.details} h={14} w={150} my={4} />
      </div>
      <div className={classes.money}>
        <Skeleton className={classes.status} h={24} w={104} />
        <Skeleton className={classes.total} h={20} w={96} my={4} />
      </div>
      <Skeleton className={classes.action} h={44} w={76} radius={10} />
    </div>
  )
}
