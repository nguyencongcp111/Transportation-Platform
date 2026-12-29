import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  TRIP_NOT_ON_SALE: 'Chuyến đã bị huỷ hoặc ngừng bán vé.',
  HOLD_EXPIRED: 'Đã hết thời gian giữ chỗ.',
  HOLD_NOT_FOUND: 'Đã hết thời gian giữ chỗ.',
  BOOKING_PENDING: 'Bạn có đơn đang chờ thanh toán.',
  BOOKING_NOT_FOUND: 'Không tìm thấy đơn này.',
  BOOKING_EXPIRED: 'Đã hết giờ thanh toán.',
  BOOKING_NOT_PAYABLE: 'Đơn này không còn chờ thanh toán.',
  PAYMENT_GATEWAY_UNAVAILABLE: 'Chưa kết nối được cổng thanh toán.',
}

/** Why creating or paying a booking failed. The server's own details are English and stay out of it. */
export function bookingErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return getErrorMessage(error)
  const known = error.code && MESSAGES[error.code]
  if (known) return known
  return error.kind === 'other' || error.kind === 'validation'
    ? 'Vui lòng tải lại trang và thử lại.'
    : getErrorMessage(error)
}

/** The booking that already waits for payment on this trip, when that is why the request was refused. */
export function pendingBookingFrom(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== 'BOOKING_PENDING') return null
  const bookingId = (error.body as { bookingId?: unknown } | null | undefined)?.bookingId
  return typeof bookingId === 'string' ? bookingId : null
}
