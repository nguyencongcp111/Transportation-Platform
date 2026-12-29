import { TicketCard } from '@/areas/customer/booking/TicketCard'
import type { TripDetail } from '@/areas/customer/trips/types'
import { formatPhone } from './passengerRules'
import type { Booking } from './types'

/** The booking as a ticket, with who sits where and what it cost. */
export function BookingTicket({ booking, trip }: { booking: Booking; trip?: TripDetail }) {
  const { pickup, dropoff } = booking
  const { status, totalLabel } = words(booking)
  return (
    <TicketCard
      title={`Đơn ${booking.bookingCode}`}
      status={status}
      trip={{
        origin: pickup,
        destination: dropoff,
        departureTime: pickup.time,
        arrivalTime: dropoff.time,
        durationMinutes: Math.round((Date.parse(dropoff.time) - Date.parse(pickup.time)) / 60_000),
        providerName: trip?.providerName,
        vehicleTypeName: trip?.vehicleTypeName,
        seatClasses: trip?.seatClasses,
      }}
      seats={booking.items.map((item) => ({
        ...item,
        passenger: [item.passengerName, item.passengerPhone && formatPhone(item.passengerPhone)]
          .filter(Boolean)
          .join(' · '),
      }))}
      total={{ label: totalLabel, amount: booking.totalAmount }}
    />
  )
}

function words({ status, refund }: Booking): { status: string; totalLabel: string } {
  switch (status) {
    case 'PENDING_PAYMENT':
      return { status: 'Chờ thanh toán', totalLabel: 'Tổng tiền' }
    case 'CONFIRMED':
      return { status: 'Đã thanh toán', totalLabel: 'Đã trả' }
    default:
      return {
        status: status === 'EXPIRED' ? 'Hết hạn' : 'Đã huỷ',
        totalLabel: !refund
          ? 'Chưa thanh toán'
          : refund.status === 'SUCCEEDED'
            ? 'Đã hoàn'
            : 'Đang hoàn',
      }
  }
}
