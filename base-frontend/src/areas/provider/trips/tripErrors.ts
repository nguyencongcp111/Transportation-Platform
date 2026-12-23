import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import { MAX_RANGE_DAYS, MAX_SCHEDULE_DAYS, START_AFTER_END, displayDate } from './tripRules'

const MESSAGES: Record<string, string> = {
  PROVIDER_ACCESS_DENIED: 'Tài khoản chưa thuộc nhà xe đã được duyệt.',
  TRIP_NOT_FOUND: 'Không tìm thấy chuyến.',
  TRIP_NOT_EDITABLE: 'Chỉ sửa hoặc xoá được chuyến nháp chưa mở bán.',
  TRIP_SALE_STATE_NOT_CHANGEABLE: 'Không đổi được trạng thái bán của chuyến này.',
  TRIP_INVENTORY_CANCELLED: 'Chuyến đã bị huỷ, không mở bán lại được.',
  BOOKING_UNAVAILABLE: 'Hệ thống đặt vé không phản hồi, vui lòng thử lại sau.',
  ROUTE_NOT_FOUND: 'Không tìm thấy tuyến.',
  ROUTE_INACTIVE: 'Tuyến đang ngừng dùng.',
  VEHICLE_NOT_FOUND: 'Không tìm thấy xe.',
  VEHICLE_INACTIVE: 'Xe đang ngừng dùng.',
  START_DATE_AFTER_END_DATE: START_AFTER_END,
}

const REASONS: Record<string, string> = {
  NOT_DRAFT: 'Chỉ mở bán được chuyến nháp.',
  PROVIDER_NOT_APPROVED: 'Nhà xe chưa được duyệt.',
  DEPARTED: 'Chuyến đã qua giờ khởi hành.',
  NO_CANCELLATION_POLICY: 'Nhà xe chưa có chính sách huỷ vé.',
  NO_SEATS: 'Xe chưa có ghế nào.',
  MISSING_FARE: 'Có hạng ghế của xe chưa đặt giá. Hãy sửa chuyến và nhập đủ giá.',
  ROUTE_INACTIVE: 'Tuyến đang ngừng dùng.',
  VEHICLE_INACTIVE: 'Xe đang ngừng dùng.',
  VEHICLE_CONFLICT: 'Xe có chuyến khác trùng giờ.',
}

export const SCHEDULE_TOO_LONG = `Lịch kéo dài tối đa ${MAX_SCHEDULE_DAYS} ngày.`
export const NO_FUTURE_RUN = 'Không còn chuyến nào ở tương lai trong các ngày đã chọn.'

/** VALIDATION_ERROR by the first refused field. */
const FIELDS: Record<string, string> = {
  departureTime: 'Giờ khởi hành phải ở tương lai.',
  fares: 'Hạng ghế của xe vừa thay đổi. Hãy tải lại trang và nhập lại giá.',
  to: `Đến ngày phải từ ngày bắt đầu trở đi và cách tối đa ${MAX_RANGE_DAYS} ngày.`,
  endDate: SCHEDULE_TOO_LONG,
  daysOfWeek: NO_FUTURE_RUN,
}

type Details = {
  reason?: string
  conflicts?: { date: string }[]
  errors?: { field: string }[]
}

const details = (error: ApiError) => (error.body ?? {}) as Details

/** Vietnamese message for trip errors, by stable error code (and reason when a trip cannot be opened). */
export function tripErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError) || !error.code) return getErrorMessage(error)
  const { reason, conflicts, errors } = details(error)
  if (error.code === 'TRIP_NOT_OPENABLE')
    return REASONS[reason ?? ''] ?? 'Chưa mở bán được chuyến này.'
  if (error.code === 'VEHICLE_SCHEDULE_CONFLICT') {
    const dates = (conflicts ?? []).map((c) => displayDate(c.date)).join(', ')
    return `Xe đã có chuyến trùng giờ vào: ${dates}.`
  }
  if (error.code === 'VALIDATION_ERROR')
    return FIELDS[errors?.[0]?.field ?? ''] ?? getErrorMessage(error)
  return MESSAGES[error.code] ?? getErrorMessage(error)
}

export const isBookingUnavailable = (error: unknown) =>
  error instanceof ApiError && error.code === 'BOOKING_UNAVAILABLE'
