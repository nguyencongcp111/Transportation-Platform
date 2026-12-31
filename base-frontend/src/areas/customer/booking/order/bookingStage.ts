import type { BookingResponse } from './types'

/** What step 3 shows. */
export type BookingStage =
  | 'starting'
  | 'qr'
  | 'failed'
  /** The gateway never got the payment. */
  | 'unreachable'
  /** Too late to pay, but the booking has not ended yet. */
  | 'late'
  | 'confirmed'
  | 'expired'
  | 'cancelled'

export const STAGE_TITLE: Record<BookingStage, string> = {
  starting: 'Quét mã để thanh toán',
  qr: 'Quét mã để thanh toán',
  failed: 'Thanh toán chưa thành công.',
  unreachable: 'Chưa kết nối được cổng thanh toán.',
  late: 'Đã hết giờ thanh toán.',
  confirmed: 'Đặt vé thành công',
  expired: 'Đơn đã hết hạn',
  cancelled: 'Đơn đã huỷ',
}

export function bookingStage(
  { status, payment }: Pick<BookingResponse, 'status' | 'payment'>,
  {
    secondsLeft,
    starting,
    startFailed,
  }: { secondsLeft: number; starting: boolean; startFailed: boolean },
): BookingStage {
  if (status === 'CONFIRMED') return 'confirmed'
  if (status === 'EXPIRED') return 'expired'
  if (status === 'CANCELLED') return 'cancelled'
  if (secondsLeft <= 0) return 'late'
  if (starting) return 'starting'
  if (!payment) return startFailed ? 'unreachable' : 'starting'
  if (payment.status !== 'PENDING') return payment.status === 'SUCCEEDED' ? 'starting' : 'failed'
  return payment.qrPayload ? 'qr' : 'unreachable'
}
